import { useState, useEffect, useRef } from "react";
import { useApp } from "../context/AppContext";
import { api } from "../lib/api";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "./ui/avatar";
import { Badge } from "./ui/badge";
import { ScrollArea } from "./ui/scroll-area";
import { Separator } from "./ui/separator";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator } from "./ui/dropdown-menu";
import { formatRelativeTime, isAdmin } from "../lib/utils";
import {
  MessageSquare,
  Users,
  RotateCcw,
  X,
  Send,
  ChevronDown,
  MoreHorizontal,
  Shield,
  Bell,
  Mic,
  Paperclip,
} from "lucide-react";
import { cn } from "../lib/utils";

export default function GlobalChatSidebar() {
  const {
    activeClass,
    state,
    addChatMessage,
    playSound,
  } = useApp();

  const { globalChat } = state;
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [onlineUsers, setOnlineUsers] = useState<Array<{ email: string; name: string; avatar?: string }>>([]);
  const [showImpersonate, setShowImpersonate] = useState(false);
  const [impersonateAs, setImpersonateAs] = useState("");
  const [showJumpButton, setShowJumpButton] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    loadOnlineUsers();
    scrollToBottom();
  }, [activeClass]);

  useEffect(() => {
    scrollToBottom();
  }, [globalChat]);

  const loadOnlineUsers = async () => {
    try {
      const response = await api.chat.getOnlineUsers(activeClass);
      if (response.ok && response.data) {
        setOnlineUsers(response.data);
      }
    } catch (error) {
      console.error("Failed to load online users:", error);
    }
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const handleScroll = () => {
    if (messagesContainerRef.current) {
      const { scrollTop, scrollHeight, clientHeight } = messagesContainerRef.current;
      setShowJumpButton(scrollHeight - scrollTop - clientHeight > 100);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim() || sending) return;

    const content = message.trim();
    setMessage("");
    setSending(true);

    try {
      const response = await api.chat.send(activeClass, content, impersonateAs || undefined);
      if (response.ok && response.data) {
        addChatMessage(response.data);
        playSound("message");
      }
    } catch (error) {
      console.error("Failed to send message:", error);
    } finally {
      setSending(false);
    }
  };

  const handleJumpToLatest = () => {
    scrollToBottom();
    setShowJumpButton(false);
  };

  const currentUserEmail = ""; // Would come from auth context

  return (
    <aside id="globalChatSidebar" className="flex flex-col h-full">
      <div className="p-4 border-b border-white/10 flex items-center justify-between bg-studyhub-card/60">
        <div className="flex items-center gap-2.5">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
          <div>
            <h3 id="chatPanelTitle" className="font-bold text-xs uppercase tracking-wider">
              💬 Chat {activeClass}
            </h3>
            <p className="text-[10px] text-gray-400">
              {onlineUsers.length} online • Klikni na jméno pro profil
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" onClick={loadOnlineUsers} title="Obnovit zprávy" className="text-xs">
            <RotateCcw className="w-4 h-4" />
          </Button>
        </div>
      </div>

      <ScrollArea className="flex-1" onScroll={handleScroll}>
        <div ref={messagesContainerRef} className="p-3.5 space-y-3 flex flex-col" id="globalChatMessages">
          {globalChat.length === 0 ? (
            <p className="text-xs text-gray-500 text-center my-auto">Žádné zprávy. Buď první!</p>
          ) : (
            globalChat.map((msg) => (
              <ChatMessage
                key={msg.id}
                message={msg}
                isOwn={msg.author_email === currentUserEmail}
                isImpersonated={!!msg.impersonated_by}
              />
            ))
          )}
          <div ref={messagesEndRef} />
        </div>
      </ScrollArea>

      {isAdmin("") && (
        <div id="adminImpersonateBar" className={cn("px-3 pt-2.5 pb-1 bg-red-950/30 border-t border-red-500/30", showImpersonate ? "" : "hidden")}>
          <label className="block text-[10px] font-bold text-red-300 mb-1">🎭 Admin Impersonation — Psát jako:</label>
          <select
            value={impersonateAs}
            onChange={(e) => setImpersonateAs(e.target.value)}
            className="w-full bg-studyhub-card border border-red-500/40 rounded-lg px-2 py-1 text-[11px]"
          >
            <option value="">Já (Normálně)</option>
            {onlineUsers.map((u) => (
              <option key={u.email} value={u.email}>{u.name} ({u.email})</option>
            ))}
          </select>
        </div>
      )}

      <Button
        id="chatJumpToLatest"
        className={cn("chat-jump mx-3 mb-3", showJumpButton ? "" : "hidden")}
        onClick={handleJumpToLatest}
        variant="outline"
        size="sm"
      >
        ↓ Nové zprávy
      </Button>

      <form onSubmit={handleSendMessage} className="p-3 border-t border-white/10 bg-studyhub-card/70 flex gap-2">
        <Input
          id="globalChatInput"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Napiš zprávu celé třídě..."
          className="flex-1"
          maxLength={350}
          disabled={sending}
        />
        <Button type="submit" id="globalChatSendBtn" loading={sending} size="sm" className="shrink-0">
          <Send className="w-4 h-4" />
        </Button>
      </form>
    </aside>
  );
}

function ChatMessage({ message, isOwn, isImpersonated }: { message: any; isOwn: boolean; isImpersonated: boolean }) {
  return (
    <div
      className={cn(
        "flex gap-2 max-w-[85%]",
        isOwn ? "justify-end" : "justify-start"
      )}
      data-message-id={message.id}
      data-author={message.author_email}
    >
      {!isOwn && (
        <Avatar className="w-6 h-6 flex-shrink-0 mt-0.5">
          <AvatarImage src={message.author_avatar} alt="" />
          <AvatarFallback className="text-xs">{message.author_name?.charAt(0) || "?"}</AvatarFallback>
        </Avatar>
      )}

      <div className={cn(
        "relative rounded-2xl px-4 py-2",
        isOwn
          ? "bg-primary rounded-tr-lg rounded-br-none"
          : "bg-white/5 rounded-tl-lg rounded-bl-none border border-white/10"
      )}>
        {!isOwn && (
          <p className="text-xs font-medium text-gray-300 mb-1">{message.author_name}</p>
        )}

        <p className="text-sm whitespace-pre-wrap break-words">{message.content}</p>

        <div className="flex items-center justify-end gap-2 mt-1.5">
          <span className="text-[10px] text-gray-400">{formatRelativeTime(message.created_at)}</span>
          {isImpersonated && (
            <Badge variant="destructive" className="text-[10px]">Impersonated</Badge>
          )}
        </div>
      </div>

      {isOwn && (
        <Avatar className="w-6 h-6 flex-shrink-0 mt-0.5 ml-auto">
          <AvatarFallback className="text-xs">TY</AvatarFallback>
        </Avatar>
      )}
    </div>
  );
}