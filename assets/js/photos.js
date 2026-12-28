// Note photos live in the private Storage bucket "note-photos". The database keeps
// "storage:<user id>/<uuid>.jpg"; older notes still hold inline data URLs.
const PHOTO_BUCKET = "note-photos";
const PHOTO_PREFIX = "storage:";
const PHOTO_TTL = 7 * 24 * 3600;
// Signed URLs are reused until shortly before expiry so the browser cache works.
const signedPhotos = new Map();

function photoPaths(rawImageData) {
  return String(rawImageData || "").match(/(?<=storage:)[A-Za-z0-9-]+\/[A-Za-z0-9-]+\.[a-z0-9]+/g) || [];
}

function resolvePhotoRef(ref) {
  const value = String(ref || "");
  if (!value.startsWith(PHOTO_PREFIX)) return safeImageUrl(value);
  return safeImageUrl(signedPhotos.get(value.slice(PHOTO_PREFIX.length))?.url);
}

async function signPhotoRefs(rawValues) {
  const missing = [...new Set(rawValues.flatMap(photoPaths))]
    .filter(path => !(signedPhotos.get(path)?.expires > Date.now()));
  if (!missing.length) return;
  const { data, error } = await sb.storage.from(PHOTO_BUCKET).createSignedUrls(missing, PHOTO_TTL);
  if (error) return console.warn("Fotky se nepodařilo načíst:", error.message);
  data.forEach(item => {
    if (item.signedUrl) signedPhotos.set(item.path, { url: item.signedUrl, expires: Date.now() + (PHOTO_TTL - 3600) * 1000 });
  });
}

// Returns one reference per photo; a failed upload keeps the inline data URL so nothing is lost.
async function uploadNotePhotos(dataUrls, onEach = () => {}) {
  if (!dataUrls.length) return [];
  const { data } = await sb.auth.getUser();
  const userId = data?.user?.id;
  return Promise.all(dataUrls.map(async dataUrl => {
    if (!userId) return dataUrl;
    try {
      const blob = await (await fetch(dataUrl)).blob();
      const extension = (blob.type.split("/")[1] || "jpg").replace(/[^a-z0-9]/g, "");
      const path = `${userId}/${crypto.randomUUID()}.${extension}`;
      const { error } = await sb.storage.from(PHOTO_BUCKET).upload(path, blob, { contentType: blob.type });
      return error ? dataUrl : PHOTO_PREFIX + path;
    } catch (error) {
      return dataUrl;
    } finally {
      onEach();
    }
  }));
}

async function removeNotePhotos(rawImageData) {
  const paths = photoPaths(rawImageData);
  if (paths.length) await sb.storage.from(PHOTO_BUCKET).remove(paths);
}

async function toDataUrl(src) {
  if (src.startsWith("data:")) return src;
  try {
    const blob = await (await fetch(src)).blob();
    return await new Promise(resolve => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.readAsDataURL(blob);
    });
  } catch (error) {
    return "";
  }
}
