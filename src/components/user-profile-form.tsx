"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { STAFF_TYPE_SUGGESTIONS } from "@/lib/staff-types";
import { Bi } from "@/components/bi";

type UnitOption = { id: string; unitName: string };

type Props = {
  userId: string;
  name: string;
  username: string;
  staffId: string | null;
  phone: string | null;
  staffType: string | null;
  icPassport: string | null;
  address: string | null;
  email: string | null;
  emergencyContact: string | null;
  bankName: string | null;
  bankAccount: string | null;
  fbProfileLink: string | null;
  payRate: string | null;
  needCheckin: boolean;
  donePhotos: number;
  units: UnitOption[];
  unitIds: string[] | null;
};

export function UserProfileForm(props: Props) {
  const router = useRouter();
  const [error, setError] = useState<React.ReactNode>(null);
  const [saved, setSaved] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [unitIds, setUnitIds] = useState<string[]>(props.unitIds ?? []);

  return (
    <form
      className="grid max-w-2xl grid-cols-2 gap-3"
      action={(formData: FormData) => {
        setError(null);
        setSaved(false);
        startTransition(async () => {
          const payload = {
            name: String(formData.get("name") || ""),
            username: String(formData.get("username") || "").trim(),
            staffId: String(formData.get("staffId") || ""),
            phone: String(formData.get("phone") || ""),
            staffType: String(formData.get("staffType") || "") || null,
            icPassport: String(formData.get("icPassport") || ""),
            address: String(formData.get("address") || ""),
            email: String(formData.get("email") || ""),
            emergencyContact: String(formData.get("emergencyContact") || ""),
            bankName: String(formData.get("bankName") || ""),
            bankAccount: String(formData.get("bankAccount") || ""),
            fbProfileLink: String(formData.get("fbProfileLink") || ""),
            unitIds: unitIds.length ? unitIds : null,
            payRate: String(formData.get("payRate") || "") || undefined,
            needCheckin: formData.get("needCheckin") === "on",
            donePhotos: formData.get("donePhotos") === "on" ? "1" : "0",
          };
          const res = await fetch(`/api/users/${props.userId}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });
          if (!res.ok) {
            const data = await res.json().catch(() => ({}));
            setError(typeof data.error === "string" ? data.error : <Bi zh="保存失败" en="Failed to save" />);
            return;
          }
          setSaved(true);
          router.refresh();
        });
      }}
    >
      <label className="col-span-2 space-y-1 text-sm sm:col-span-1">
        <span className="font-medium"><Bi zh="姓名" en="Name" /></span>
        <input name="name" defaultValue={props.name} required className="input" />
      </label>
      <label className="col-span-2 space-y-1 text-sm sm:col-span-1">
        <span className="font-medium"><Bi zh="登入用户名" en="Login username" /></span>
        <input
          name="username"
          defaultValue={props.username}
          required
          minLength={3}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          className="input"
        />
        <span className="block text-xs text-neutral-500">
          <Bi
            zh="改了以后，这个人要用新的用户名登入（密码不变，大小写不拘）"
            en="After a change they log in with the new username (same password, any letter case)"
          />
        </span>
      </label>
      <label className="col-span-2 space-y-1 text-sm sm:col-span-1">
        <span className="font-medium"><Bi zh="员工编号" en="Staff ID" /></span>
        <input name="staffId" defaultValue={props.staffId ?? ""} className="input" />
      </label>
      <label className="col-span-2 space-y-1 text-sm sm:col-span-1">
        <span className="font-medium"><Bi zh="电话" en="Phone" /></span>
        <input name="phone" defaultValue={props.phone ?? ""} className="input" />
      </label>
      <label className="col-span-2 space-y-1 text-sm sm:col-span-1">
        <span className="font-medium"><Bi zh="工种" en="Staff type" /></span>
        <input name="staffType" list="staffTypeSuggestions" defaultValue={props.staffType ?? ""} className="input" />
        <datalist id="staffTypeSuggestions">
          {STAFF_TYPE_SUGGESTIONS.map((t) => (
            <option key={t} value={t} />
          ))}
        </datalist>
      </label>
      <label className="col-span-2 space-y-1 text-sm">
        <span className="font-medium"><Bi zh="单位（可选，可多选）" en="Units (optional, multiple allowed)" /></span>
        <div className="flex flex-wrap gap-x-4 gap-y-1 rounded-md border border-neutral-300 px-3 py-2">
          {props.units.length === 0 ? (
            <span className="text-neutral-400">-</span>
          ) : (
            props.units.map((u) => (
              <label key={u.id} className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={unitIds.includes(u.id)}
                  onChange={(e) =>
                    setUnitIds((prev) =>
                      e.target.checked ? [...prev, u.id] : prev.filter((id) => id !== u.id),
                    )
                  }
                />
                {u.unitName}
              </label>
            ))
          )}
        </div>
      </label>
      <label className="col-span-2 space-y-1 text-sm sm:col-span-1">
        <span className="font-medium"><Bi zh="单价" en="Pay rate" /></span>
        <input name="payRate" type="number" step="0.01" defaultValue={props.payRate ?? ""} className="input" />
      </label>
      <label className="col-span-2 space-y-1 text-sm sm:col-span-1">
        <span className="font-medium"><Bi zh="IC / 护照" en="IC / Passport" /></span>
        <input name="icPassport" defaultValue={props.icPassport ?? ""} className="input" />
      </label>
      <label className="col-span-2 space-y-1 text-sm sm:col-span-1">
        <span className="font-medium"><Bi zh="邮箱" en="Email" /></span>
        <input name="email" type="email" defaultValue={props.email ?? ""} className="input" />
      </label>
      <label className="col-span-2 space-y-1 text-sm">
        <span className="font-medium"><Bi zh="地址" en="Address" /></span>
        <textarea name="address" defaultValue={props.address ?? ""} rows={2} className="input" />
      </label>
      <label className="col-span-2 space-y-1 text-sm">
        <span className="font-medium"><Bi zh="紧急联系人" en="Emergency contact" /></span>
        <input name="emergencyContact" defaultValue={props.emergencyContact ?? ""} className="input" />
      </label>
      <label className="col-span-2 space-y-1 text-sm sm:col-span-1">
        <span className="font-medium"><Bi zh="银行" en="Bank name" /></span>
        <input name="bankName" defaultValue={props.bankName ?? ""} className="input" />
      </label>
      <label className="col-span-2 space-y-1 text-sm sm:col-span-1">
        <span className="font-medium"><Bi zh="银行账号" en="Bank account" /></span>
        <input name="bankAccount" defaultValue={props.bankAccount ?? ""} className="input" />
      </label>
      <label className="col-span-2 space-y-1 text-sm">
        <span className="font-medium"><Bi zh="Facebook 主页链接" en="Facebook profile link" /></span>
        <input
          name="fbProfileLink"
          type="url"
          placeholder="https://facebook.com/..."
          defaultValue={props.fbProfileLink ?? ""}
          className="input"
        />
      </label>
      <label className="col-span-2 flex items-center gap-2 text-sm">
        <input type="checkbox" name="needCheckin" defaultChecked={props.needCheckin} />
        <Bi zh="需要 GPS 打卡" en="Requires GPS check-in" />
      </label>
      <label className="col-span-2 flex items-center gap-2 text-sm">
        <input type="checkbox" name="donePhotos" defaultChecked={props.donePhotos > 0} />
        <Bi zh="不打卡时，需要上传完成照片" en="Requires a completion photo (no check-in staff)" />
      </label>

      {error ? <p className="col-span-2 text-sm text-red-600">{error}</p> : null}
      {saved ? (
        <p className="col-span-2 text-sm text-emerald-700">
          <Bi zh="已保存" en="Saved" />
        </p>
      ) : null}

      <button
        type="submit"
        disabled={isPending}
        className="col-span-2 rounded-md bg-purple-700 hover:bg-purple-800 px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
      >
        {isPending ? <Bi zh="保存中..." en="Saving..." /> : <Bi zh="保存" en="Save" />}
      </button>

      <style jsx>{`
        .input {
          width: 100%;
          border: 1px solid #d4d4d4;
          border-radius: 6px;
          padding: 8px 12px;
          font-size: 14px;
        }
      `}</style>
    </form>
  );
}
