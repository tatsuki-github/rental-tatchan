import {
  type LifeCounselorRequest,
  type LifeCounselorResponse,
  isHighDistressContext,
} from "../../shared/life-counselor.ts";
import type { ShareChannel } from "../../shared/telemetry.ts";
import { DeliverableCardShell } from "./DeliverableCardShell.tsx";

interface LifeCounselorDeliverableCardProps {
  readonly request: LifeCounselorRequest;
  readonly response: LifeCounselorResponse;
  readonly isCopied?: boolean;
  readonly copyFailed?: boolean;
  readonly onCopy?: () => void;
  readonly onPrint?: () => void;
  readonly onRequestDirect?: () => void;
  readonly onTrackShare?: (channel: ShareChannel) => void;
  readonly onOpenPricing?: () => void;
  readonly isSample?: boolean;
}

export function LifeCounselorDeliverableCard({
  request,
  response,
  isCopied,
  copyFailed,
  onCopy,
  onPrint,
  onRequestDirect,
  onTrackShare,
  onOpenPricing,
  isSample = false,
}: LifeCounselorDeliverableCardProps) {
  const { note } = response;
  const highDistress = isHighDistressContext(request);

  return (
    <DeliverableCardShell
      roleId="life-counselor"
      title="人生相談たっちゃんの整理ノート"
      mode={response.mode}
      isCopied={isCopied}
      copyFailed={copyFailed}
      onCopy={onCopy}
      onPrint={onPrint}
      onRequestDirect={onRequestDirect}
      onTrackShare={onTrackShare}
      isSample={isSample}
      quotaExceeded={response.quotaExceeded}
      aiUsage={response.aiUsage}
      onOpenPricing={onOpenPricing}
      appliedPrinciples={response.appliedPrinciples}
      spacious
      headline={
        <p className="break-words text-sm leading-relaxed text-slate-800">
          {note.acknowledgment}
        </p>
      }
    >
      <section className="rounded-xl bg-slate-50/90 p-3.5 sm:p-4">
        <h3 className="text-xs font-bold text-slate-700">いま大事にしたい軸</h3>
        <p className="mt-1.5 break-words text-sm font-medium leading-relaxed text-slate-900">
          {note.coreValueAxis}
        </p>
      </section>

      <section>
        <h3 className="text-xs font-bold text-slate-700">見えている選択肢</h3>
        <ul className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3">
          {note.options.map((opt) => (
            <li
              key={opt.label.trim()}
              className="flex h-full flex-col rounded-xl bg-slate-50/80 p-3.5 last:odd:sm:col-span-2 sm:p-4"
            >
              <h4 className="break-words text-sm font-bold text-teal-900">
                {opt.label}
              </h4>
              <p className="mt-2.5 flex items-start gap-2 break-words text-xs leading-relaxed text-slate-700">
                <span
                  aria-hidden="true"
                  className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-600"
                />
                <span>
                  <span className="font-semibold text-emerald-800">
                    良い点:{" "}
                  </span>
                  {opt.merit}
                </span>
              </p>
              <p className="mt-1.5 flex items-start gap-2 break-words text-xs leading-relaxed text-slate-700">
                <span
                  aria-hidden="true"
                  className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-600"
                />
                <span>
                  <span className="font-semibold text-amber-900">注意点: </span>
                  {opt.caution}
                </span>
              </p>
            </li>
          ))}
        </ul>
      </section>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3">
        <div className="rounded-xl bg-teal-50/70 p-3.5 sm:p-4">
          <h3 className="text-xs font-bold text-teal-900">
            無理なく試せる小さな一歩
          </h3>
          <p className="mt-1.5 break-words text-sm leading-relaxed text-slate-800">
            {note.tinyStep}
          </p>
        </div>
        <div className="rounded-xl bg-slate-50/90 p-3.5 sm:p-4">
          <h3 className="text-xs font-bold text-slate-700">
            いったん手放していい思い込み
          </h3>
          <p className="mt-1.5 break-words text-sm leading-relaxed text-slate-800">
            {note.letGoBelief}
          </p>
        </div>
      </div>

      <div className="rounded-xl bg-emerald-50/70 p-3.5 sm:p-4">
        <h3 className="text-xs font-bold text-emerald-900">
          たっちゃんからの一言
        </h3>
        <p className="mt-1.5 break-words text-sm leading-relaxed text-slate-800">
          {note.counselorAdvice}
        </p>
      </div>

      {highDistress ? (
        <aside
          aria-label="相談窓口と注意事項"
          className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-sm leading-relaxed text-amber-950 sm:p-4"
        >
          <p className="font-semibold">
            いまはかなり消耗している状態かもしれません。無理に答えを出さず、まずは休むこと・身近な人や専門窓口を頼ることを最優先にしてください。
          </p>
          <p className="mt-1 text-xs text-amber-900">
            ※ 医療・心理診断・法律・金融の専門助言ではありません。
          </p>
          <ul className="mt-2.5 space-y-2 text-sm leading-relaxed">
            <li className="rounded-lg bg-white/90 p-3 shadow-xs">
              <p className="font-medium">
                よりそいホットライン（24時間・無料）
              </p>
              <div className="mt-1.5 flex flex-wrap gap-2">
                <a
                  href="tel:0120279338"
                  className="inline-flex min-h-11 items-center rounded-lg border border-amber-300 bg-white px-3 py-1 font-semibold tabular-nums underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-800"
                >
                  0120-279-338
                </a>
                <a
                  href="tel:0120279226"
                  className="inline-flex min-h-11 items-center rounded-lg border border-amber-300 bg-white px-3 py-1 font-semibold tabular-nums underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-800"
                >
                  0120-279-226
                </a>
              </div>
              <p className="mt-1 text-xs text-amber-900">
                ※ 岩手・宮城・福島からは 0120-279-226
              </p>
            </li>
            <li className="rounded-lg bg-white/90 p-3 shadow-xs">
              <p className="font-medium">こころの健康相談統一ダイヤル</p>
              <div className="mt-1.5">
                <a
                  href="tel:0570064556"
                  className="inline-flex min-h-11 items-center rounded-lg border border-amber-300 bg-white px-3 py-1 font-semibold tabular-nums underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-800"
                >
                  0570-064-556
                </a>
              </div>
            </li>
            <li className="rounded-lg bg-white/90 p-3 shadow-xs">
              <p className="font-medium">
                危険や緊急性を感じる場合（最寄りの医療機関も）
              </p>
              <div className="mt-1.5 flex flex-wrap gap-2">
                <a
                  href="tel:110"
                  className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-amber-300 bg-white px-3 py-1 font-semibold tabular-nums underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-800"
                >
                  110
                </a>
                <a
                  href="tel:119"
                  className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-amber-300 bg-white px-3 py-1 font-semibold tabular-nums underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-800"
                >
                  119
                </a>
              </div>
            </li>
          </ul>
        </aside>
      ) : (
        <p className="rounded-xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-600 sm:p-3.5">
          {note.safetyNotice}
        </p>
      )}
    </DeliverableCardShell>
  );
}
