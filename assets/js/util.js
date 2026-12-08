    function escapeHtml(str) {
      return String(str || "").replace(/[&<>"']/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[m]));
    }

    // String argument inside an inline handler: HTML-decoding yields a valid JS literal.
    function jsArg(value) { return escapeHtml(JSON.stringify(String(value ?? ""))); }
    // Subject / class codes come from rows any student can write.
    function safeCode(value) { return String(value ?? "").replace(/[^\p{L}\p{N} _.\-]/gu, "").slice(0, 24); }
    // Only inline raster images and plain https URLs may reach an <img src>.
    function safeImageUrl(value) {
      const url = String(value ?? "");
      return /^(data:image\/(png|jpe?g|gif|webp|avif|bmp|heic);base64,[A-Za-z0-9+\/=]+|https:\/\/[^\s"'<>\\]+)$/i.test(url) ? url : "";
    }
