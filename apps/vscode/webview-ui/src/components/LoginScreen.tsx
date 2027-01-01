import { IconArrowRight } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { OhippoMascot } from "./OhippoMascot";

interface LoginScreenProps {
  onSkip: () => void;
}

export function LoginScreen({ onSkip }: LoginScreenProps) {
  return (
    <div className="h-full flex items-center justify-center p-6">
      <div className="max-w-sm w-full text-center space-y-6">
        <OhippoMascot className="h-12 mx-auto" />
        <div className="space-y-2">
          <h1 className="text-lg font-semibold">Welcome to OHippo</h1>
          <p className="text-xs leading-5">Bring your own API key and choose your model.</p>
          <p className="text-xs leading-5 text-muted-foreground">
            To add a key, run <code>ohippo</code> in a terminal and type <code>/provider</code>.
          </p>
        </div>
        <Button onClick={onSkip} className="w-full justify-center gap-2">
          Continue
          <IconArrowRight className="size-4" />
        </Button>
      </div>
    </div>
  );
}
