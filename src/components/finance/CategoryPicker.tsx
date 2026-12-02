import { useMemo, useState } from "react";
import addBold from "@iconify-icons/solar/add-bold";
import penLinear from "@iconify-icons/solar/pen-linear";
import starsMinimalisticBold from "@iconify-icons/solar/stars-minimalistic-bold";
import trashBinTrashLinear from "@iconify-icons/solar/trash-bin-trash-linear";
import unreadLinear from "@iconify-icons/solar/unread-linear";
import wallet2Bold from "@iconify-icons/solar/wallet-2-bold";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SolarIcon, type SolarIconData } from "@/components/ui/solar-icon";
import {
  CATEGORIES,
  categoriesByType,
  categoryToneClass,
  getCategory,
  HUE_OPTIONS,
  ICON_OPTIONS,
  PICKER_ICONS,
} from "@/lib/categories";
import { uid } from "@/lib/format";
import { useFiGo } from "@/lib/store";
import { useUI } from "@/lib/ui-store";
import type { TransactionType } from "@/lib/types";
import { cn } from "@/lib/utils";

type Editor = { id?: string; name: string; icon: string; hue: number };

/** Chọn danh mục: dùng chung cho Thu/Chi, Hoá đơn, Ngân sách. Thêm, sửa, xoá ở đâu cũng đồng bộ. */
export function CategoryPicker({
  type,
  value,
  onChange,
  allOption,
}: {
  type: TransactionType;
  value: string;
  onChange: (id: string) => void;
  allOption?: { id: string; label: string };
}) {
  const custom = useFiGo((s) => s.customCategories);
  const setCustom = useFiGo((s) => s.setCustomCats);
  const hidden = useFiGo((s) => s.hiddenCategories);
  const setHidden = useFiGo((s) => s.setHiddenCats);
  const requestConfirm = useUI((s) => s.requestConfirm);
  const [manage, setManage] = useState(false);
  const [editor, setEditor] = useState<Editor | null>(null);
  const categories = useMemo(() => {
    void custom;
    void hidden;
    return categoriesByType(type);
  }, [type, custom, hidden]);

  const save = () => {
    if (!editor) return;
    const name = editor.name.trim();
    if (!name) {
      toast.error("Vui lòng nhập tên danh mục.");
      return;
    }
    if (
      categoriesByType(type).some(
        (c) => c.name.toLowerCase() === name.toLowerCase() && c.id !== editor.id,
      )
    ) {
      toast.error("Tên danh mục này đã có.");
      return;
    }
    const id = editor.id ?? `cat_${uid()}`;
    const item = {
      id,
      name,
      type: editor.id ? getCategory(id).type : type,
      icon: editor.icon,
      hue: editor.hue,
    };
    setCustom(
      custom.some((c) => c.id === id)
        ? custom.map((c) => (c.id === id ? item : c))
        : [...custom, item],
    );
    onChange(id);
    setEditor(null);
    toast.success(editor.id ? "Đã cập nhật danh mục." : "Đã thêm danh mục mới.");
  };
  const del = async () => {
    if (!editor?.id) return;
    const targetId = editor.id;
    const targetName = editor.name;
    const builtin = CATEGORIES.some((x) => x.id === targetId);
    const ok = await requestConfirm({
      title: `Xoá danh mục "${targetName}"?`,
      description: builtin
        ? "Các giao dịch cũ đã ghi với danh mục này vẫn được giữ nguyên."
        : 'Các giao dịch cũ với danh mục này sẽ chuyển thành "Chi khác".',
      confirmLabel: "Xoá danh mục",
    });
    if (!ok) return;
    if (builtin) setHidden([...hidden, targetId]);
    setCustom(custom.filter((c) => c.id !== targetId));
    if (value === targetId)
      onChange(
        allOption?.id ?? categoriesByType(type).find((c) => c.id !== targetId)?.id ?? "khac_chi",
      );
    setEditor(null);
  };

  const tile = (
    id: string,
    label: string,
    icon: SolarIconData,
    hue: number | null,
    onClick: () => void,
    selected: boolean,
    badge?: boolean,
  ) => (
    <button
      key={id}
      type="button"
      onClick={onClick}
      className={cn(
        "tactile relative flex flex-col items-center gap-1.5 rounded-xl border p-2 text-center transition-colors",
        selected
          ? "border-primary bg-accent/80 text-foreground ring-1 ring-primary"
          : "border-border bg-card hover:border-primary/35 hover:bg-accent/35",
      )}
    >
      <span
        className={cn(
          "flex size-10 items-center justify-center rounded-[13px] transition-colors",
          selected
            ? "bg-primary text-primary-foreground"
            : hue !== null
              ? categoryToneClass(hue)
              : "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400",
        )}
      >
        <SolarIcon icon={icon} className="size-[21px]" />
      </span>
      <span className="line-clamp-2 min-h-[1.6em] text-[11px] font-medium leading-tight">
        {label}
      </span>
      {selected && (
        <span className="absolute right-1.5 top-1.5 flex size-3.5 items-center justify-center rounded-full bg-primary text-primary-foreground">
          <SolarIcon icon={unreadLinear} className="size-2.5" />
        </span>
      )}
      {badge && (
        <SolarIcon
          icon={penLinear}
          className="absolute right-1.5 top-1.5 size-3 text-muted-foreground"
        />
      )}
    </button>
  );

  return (
    <div>
      <div className="flex items-center justify-between">
        <Label>Danh mục</Label>
        <button
          type="button"
          onClick={() => {
            setManage(!manage);
            setEditor(null);
          }}
          className="tactile rounded-lg px-2 py-0.5 text-xs font-medium text-primary hover:bg-accent"
        >
          {manage ? "Xong" : "Chỉnh sửa"}
        </button>
      </div>
      {editor ? (
        <div className="mt-2 space-y-3 rounded-xl border border-border bg-muted/40 p-3">
          <Input
            value={editor.name}
            onChange={(e) => setEditor({ ...editor, name: e.target.value })}
            placeholder="Tên danh mục"
            maxLength={30}
            className="h-10 bg-card"
            autoFocus
          />
          <div className="grid grid-cols-5 gap-2">
            {PICKER_ICONS.map((key) => {
              const icon = ICON_OPTIONS[key] ?? starsMinimalisticBold;
              const on = editor.icon === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setEditor({ ...editor, icon: key })}
                  aria-label={key}
                  className={cn(
                    "tactile flex h-10 items-center justify-center rounded-xl transition-colors",
                    on
                      ? "bg-primary text-primary-foreground ring-2 ring-primary/30"
                      : cn("hover:opacity-90", categoryToneClass(editor.hue)),
                  )}
                >
                  <SolarIcon icon={icon} className="size-5" />
                </button>
              );
            })}
          </div>
          <div className="flex gap-2">
            <Button type="button" onClick={save} className="h-9 flex-1">
              {editor.id ? "Lưu" : "Thêm danh mục"}
            </Button>
            {editor.id && (
              <Button
                type="button"
                variant="outline"
                onClick={del}
                className="h-9 text-destructive"
              >
                <SolarIcon icon={trashBinTrashLinear} className="size-4" /> Xoá
              </Button>
            )}
            <Button type="button" variant="ghost" onClick={() => setEditor(null)} className="h-9">
              Huỷ
            </Button>
          </div>
        </div>
      ) : (
        <>
          <div className="mt-2 grid max-h-56 grid-cols-4 gap-2 overflow-y-auto pr-1">
            {allOption &&
              tile(
                allOption.id,
                allOption.label,
                wallet2Bold,
                null,
                () => onChange(allOption.id),
                !manage && value === allOption.id,
              )}
            {categories.map((c) =>
              tile(
                c.id,
                c.name,
                c.icon,
                c.hue,
                () => {
                  if (manage) {
                    const existingIcon =
                      custom.find((x) => x.id === c.id)?.icon ||
                      Object.entries(ICON_OPTIONS).find(([, comp]) => comp === c.icon)?.[0] ||
                      "";
                    setEditor({ id: c.id, name: c.name, icon: existingIcon, hue: c.hue });
                  } else {
                    onChange(c.id);
                  }
                },
                !manage && value === c.id,
                manage,
              ),
            )}
            <button
              type="button"
              onClick={() =>
                setEditor({
                  name: "",
                  icon: "bag",
                  hue: HUE_OPTIONS[custom.length % HUE_OPTIONS.length] ?? 155,
                })
              }
              className="flex flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-border p-2 text-muted-foreground transition-colors hover:border-primary hover:text-primary"
            >
              <span className="flex size-10 items-center justify-center rounded-[13px] bg-muted">
                <SolarIcon icon={addBold} className="size-5" />
              </span>
              <span className="text-[11px] font-medium">Thêm mới</span>
            </button>
          </div>
          {manage && hidden.length > 0 && (
            <button
              type="button"
              onClick={() => setHidden([])}
              className="mt-2 text-xs text-muted-foreground underline"
            >
              Khôi phục {hidden.length} danh mục đã xoá
            </button>
          )}
        </>
      )}
    </div>
  );
}
