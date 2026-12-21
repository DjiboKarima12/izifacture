import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export type FirstStep = {
  done: boolean;
  title: string;
  description: string;
  href: string;
  action: string;
};

/**
 * « Premiers pas » d'une boutique qui démarre.
 *
 * Un inscrit qui arrive sur un tableau de bord vide ne sait pas par où
 * commencer, et part sans avoir rien créé. La carte lui donne trois gestes,
 * dans l'ordre où ils se font au comptoir. Chaque étape se coche d'après les
 * VRAIES données (boutique, catalogue, ventes) : rien à stocker, rien à
 * désynchroniser, et la carte disparaît d'elle-même une fois tout fait.
 *
 * Une seule action `primary` : celle de la prochaine étape. Les autres restent
 * accessibles, mais en retrait.
 */
export function FirstSteps({ steps }: { steps: FirstStep[] }) {
  const doneCount = steps.filter((s) => s.done).length;
  if (doneCount === steps.length) return null;
  const next = steps.findIndex((s) => !s.done);

  return (
    <Card className="animate-rise-in mt-5">
      <CardHeader className="flex-row items-start justify-between gap-4 pb-4">
        <div className="space-y-1">
          <h2 className="text-base font-semibold">Premiers pas</h2>
          <p className="text-sm text-muted-foreground">
            Trois étapes pour encaisser votre première vente avec MaMaFacture.
          </p>
        </div>
        <span className="tabular shrink-0 text-sm font-medium text-muted-foreground">
          {doneCount} sur {steps.length}
        </span>
      </CardHeader>
      <CardContent className="px-0 pb-0">
        <ol className="divide-y divide-border border-t border-border">
          {steps.map((step, i) => (
            <li key={step.href} className="flex flex-wrap items-center gap-x-4 gap-y-3 px-6 py-4">
              <span
                className={cn(
                  "flex size-8 shrink-0 items-center justify-center rounded-md text-sm font-semibold",
                  step.done
                    ? "bg-status-paid-bg text-status-paid"
                    : "bg-secondary text-muted-foreground",
                )}
              >
                {step.done ? (
                  <Check className="size-4" aria-hidden />
                ) : (
                  <span className="tabular">{i + 1}</span>
                )}
              </span>
              <div className="min-w-0 flex-1 basis-0">
                <p
                  className={cn(
                    "font-medium",
                    step.done && "text-muted-foreground line-through",
                  )}
                >
                  {step.title}
                  {step.done ? <span className="sr-only"> (fait)</span> : null}
                </p>
                {step.done ? null : (
                  <p className="text-sm text-muted-foreground">{step.description}</p>
                )}
              </div>
              {step.done ? null : (
                // Sur téléphone, le bouton passe sous le texte, aligné sur lui.
                <div className="w-full pl-12 sm:w-auto sm:pl-0">
                  <Button asChild size="sm" variant={i === next ? "primary" : "outline"}>
                    <Link href={step.href}>
                      {step.action}
                      <ArrowRight aria-hidden />
                    </Link>
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ol>
      </CardContent>
    </Card>
  );
}
