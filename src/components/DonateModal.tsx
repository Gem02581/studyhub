import { Button } from "./ui/button";
import { Card, CardContent } from "./ui/card";
import { X, Coffee, Heart, Bitcoin, Wallet, Send } from "lucide-react";
import { cn } from "../lib/utils";

interface DonateModalProps {
  onClose: () => void;
}

export default function DonateModal({ onClose }: DonateModalProps) {
  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <Card className="w-full max-w-md animate-scale-in">
        <div className="flex items-center justify-between p-4 border-b border-white/10">
          <h3 className="font-bold text-lg flex items-center gap-2">
            <Heart className="w-5 h-5 text-red-400" />
            Podpoř projekt
          </h3>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="w-5 h-5" />
          </Button>
        </div>

        <CardContent className="p-4 space-y-4">
          <p className="text-center text-gray-400">
            StudyHub je open-source projekt pro studenty. Pokud ti aplikace pomáhá, rád přijmu jakoukoli podporu!
          </p>

          <div className="grid grid-cols-2 gap-3">
            <DonateOption
              icon={<Coffee className="w-6 h-6" />}
              title="Ko-fi"
              description="Jednorázová káva"
              onClick={() => window.open("https://ko-fi.com", "_blank")}
            />
            <DonateOption
              icon={<Wallet className="w-6 h-6" />}
              title="Revolut"
              description="Rychlý převod"
              onClick={() => window.open("https://revolut.me", "_blank")}
            />
            <DonateOption
              icon={<Send className="w-6 h-6" />}
              title="PayPal"
              description="Mezinárodní platby"
              onClick={() => window.open("https://paypal.me", "_blank")}
            />
            <DonateOption
              icon={<Bitcoin className="w-6 h-6" />}
              title="Bitcoin"
              description="BTC: bc1q..."
              onClick={() => navigator.clipboard.writeText("bc1qexampleaddress")}
            />
          </div>

          <p className="text-center text-xs text-gray-500">
            Děkuji za každou podporu! ❤️
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

function DonateOption({ icon, title, description, onClick }: any) {
  return (
    <Button
      variant="outline"
      className="h-24 flex flex-col gap-1 p-4"
      onClick={onClick}
    >
      <div className="text-2xl">{icon}</div>
      <span className="font-bold text-sm">{title}</span>
      <span className="text-xs text-gray-400">{description}</span>
    </Button>
  );
}