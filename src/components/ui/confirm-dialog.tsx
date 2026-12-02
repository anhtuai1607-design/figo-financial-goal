import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { buttonVariants } from "@/components/ui/button";
import { useUI } from "@/lib/ui-store";
import { cn } from "@/lib/utils";

export function ConfirmDialog() {
  const dialog = useUI((s) => s.confirmDialog);
  const resolveConfirm = useUI((s) => s.resolveConfirm);

  return (
    <AlertDialog
      open={Boolean(dialog?.open)}
      onOpenChange={(open) => {
        if (!open) resolveConfirm(false);
      }}
    >
      <AlertDialogContent className="w-[calc(100%-2rem)] max-w-sm rounded-2xl border-border">
        <AlertDialogHeader>
          <AlertDialogTitle>{dialog?.title ?? "Xác nhận thao tác"}</AlertDialogTitle>
          {dialog?.description && (
            <AlertDialogDescription>{dialog.description}</AlertDialogDescription>
          )}
        </AlertDialogHeader>
        <AlertDialogFooter className="gap-2 sm:gap-2">
          <AlertDialogCancel onClick={() => resolveConfirm(false)}>
            {dialog?.cancelLabel ?? "Huỷ"}
          </AlertDialogCancel>
          <AlertDialogAction
            onClick={() => resolveConfirm(true)}
            className={cn(
              dialog?.destructive !== false && buttonVariants({ variant: "destructive" }),
            )}
          >
            {dialog?.confirmLabel ?? "Xác nhận"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
