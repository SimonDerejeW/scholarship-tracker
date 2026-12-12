"use client";

import { Users } from "lucide-react";
import { useActionState, type MouseEvent } from "react";
import { FormError } from "@/components/board";
import { Button } from "@/components/ui/button";
import type { FormState } from "@/server/catalog-actions";

/** Shares a Private entry to the Catalog, for good, once the Member confirms. */
export function ShareToCatalog({ action }: { action: (state: FormState) => Promise<FormState> }) {
  const [state, formAction, pending] = useActionState(action, {});

  function confirmShare(event: MouseEvent) {
    if (!confirm("Everyone in the circle will see it and can edit it. This can't be undone.")) {
      event.preventDefault();
    }
  }

  return (
    <form action={formAction} className="flex flex-col items-start gap-2">
      <Button type="submit" variant="outline" disabled={pending} onClick={confirmShare}>
        <Users aria-hidden />
        Share to Catalog
      </Button>
      <FormError error={state.error} />
    </form>
  );
}
