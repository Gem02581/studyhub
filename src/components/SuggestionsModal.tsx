import { useState } from "react";
import { useApp } from "../context/AppContext";
import { api } from "../lib/api";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Textarea } from "./ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Badge } from "./ui/badge";
import { X, Lightbulb, Send, Vote, Check, Loader2 } from "lucide-react";
import { formatRelativeTime, isAdmin } from "../lib/utils";
import { cn } from "../lib/utils";

interface SuggestionsModalProps {
  onClose: () => void;
}

export default function SuggestionsModal({ onClose }: SuggestionsModalProps) {
  const { activeClass, state, addSuggestion, updateSuggestionVotes, playSound } = useApp();
  const { suggestions } = state;

  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const classSuggestions = suggestions.filter(s => !s.class_code || s.class_code === activeClass);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) return;

    setSubmitting(true);
    try {
      const response = await api.suggestions.create({
        class_code: activeClass,
        subject: "",
        title,
        description,
        author_email: "",
      });

      if (response.ok && response.data) {
        addSuggestion(response.data);
        setShowForm(false);
        setTitle("");
        setDescription("");
        playSound("success");
      }
    } catch (error) {
      console.error("Failed to create suggestion:", error);
    }
    setSubmitting(false);
  };

  const handleVote = async (suggestion: any) => {
    if (suggestion.votes.includes("current-user")) return; // Would check actual user email

    try {
      const response = await api.suggestions.vote(suggestion.id);
      if (response.ok && response.data) {
        updateSuggestionVotes(suggestion.id, response.data.votes);
        playSound("message");
      }
    } catch (error) {
      console.error("Failed to vote:", error);
    }
  };

  const hasVoted = (suggestion: any) => {
    // Would check actual user email
    return false;
  };

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <Card className="w-full max-w-2xl max-h-[90vh] animate-scale-in flex flex-col">
        <div className="flex items-center justify-between p-4 border-b border-white/10">
          <CardTitle className="flex items-center gap-2">
            <Lightbulb className="w-5 h-5" />
            Návrhy a feature requests
          </CardTitle>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="w-5 h-5" />
          </Button>
        </div>

        <div className="overflow-y-auto flex-1 p-4 space-y-4">
          {!showForm && (
            <Button className="w-full" onClick={() => setShowForm(true)}>
              <Plus className="w-4 h-4 mr-2" />
              Přidat návrh
            </Button>
          )}

          {showForm && (
            <Card className="animate-slide-up">
              <CardContent className="p-4 space-y-4">
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="flex items-center justify-between mb-2">
                    <CardTitle className="text-lg">Nový návrh</CardTitle>
                    <Button type="button" variant="ghost" size="icon" onClick={() => setShowForm(false)}>
                      <X className="w-5 h-5" />
                    </Button>
                  </div>

                  <Input
                    label="Název"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Např. Tmavý motiv pro chat, Export do PDF..."
                    required
                  />

                  <Textarea
                    label="Popis"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Popiš svůj nápad podrobně..."
                    rows={4}
                    required
                  />

                  <div className="flex justify-end gap-2">
                    <Button type="button" variant="outline" onClick={() => setShowForm(false)}>Zrušit</Button>
                    <Button type="submit" loading={submitting}>
                      <Send className="w-4 h-4 mr-2" />
                      Odeslat
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          )}

          <div id="suggestionsList" className="space-y-3">
            {classSuggestions.length === 0 ? (
              <div className="text-center py-8">
                <Lightbulb className="w-12 h-12 mx-auto mb-4 text-gray-400" />
                <p className="text-gray-400">Zatím žádné návrhy</p>
                <p className="text-xs text-gray-500 mt-1">Buď první, kdo něco navrhne!</p>
              </div>
            ) : (
              classSuggestions.map((suggestion) => (
                <SuggestionCard
                  key={suggestion.id}
                  suggestion={suggestion}
                  onVote={() => handleVote(suggestion)}
                  hasVoted={hasVoted(suggestion)}
                  voteCount={suggestion.votes.length}
                />
              ))
            )}
          </div>
        </div>
      </Card>
    </div>
  );
}

function SuggestionCard({ suggestion, onVote, hasVoted, voteCount }: any) {
  const statusColors = {
    open: "bg-blue-500/20 text-blue-400 border-blue-500/30",
    planned: "bg-amber-500/20 text-amber-400 border-amber-500/30",
    done: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
    rejected: "bg-gray-500/20 text-gray-400 border-gray-500/30",
  };

  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <h4 className="font-bold truncate">{suggestion.title}</h4>
            <Badge variant="outline" className={statusColors[suggestion.status as keyof typeof statusColors] || "bg-gray-500/20"}>
              {suggestion.status}
            </Badge>
            {suggestion.class_code && (
              <Badge variant="outline" className="font-mono">{suggestion.class_code}</Badge>
            )}
          </div>
          <p className="text-gray-400 text-sm mb-2">{suggestion.description}</p>
          <p className="text-xs text-gray-500">
            {suggestion.author_name || "Anonym"} • {formatRelativeTime(suggestion.created_at)}
          </p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <Button
            variant={hasVoted ? "primary" : "outline"}
            size="icon"
            onClick={onVote}
            className="h-10 w-10"
          >
            <Vote className={cn("w-5 h-5", hasVoted && "text-primary")} />
          </Button>
          <span className={cn("font-bold text-lg", hasVoted && "text-primary")}>
            {voteCount}
          </span>
        </div>
      </div>
    </Card>
  );
}