import {
  type LifeCounselorRequest,
  type LifeCounselorResponse,
  isHighDistressContext,
} from "../../shared/life-counselor.ts";

interface LifeCounselorDeliverableCardProps {
  readonly request: LifeCounselorRequest;
  readonly response: LifeCounselorResponse;
}

export function LifeCounselorDeliverableCard({
  request,
  response,
}: LifeCounselorDeliverableCardProps) {
  const { note } = response;
  const highDistress = isHighDistressContext(request);

  return (
    <article className="w-full space-y-4 rounded-2xl rounded-tl-sm border border-teal-200 bg-white p-4 shadow-xs sm:p-5">
      <div className="rounded-xl border border-teal-200 bg-teal-50/70 p-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-sm font-bold text-teal-900">
            人生相談たっちゃんの整理ノート
          </h2>
          <span className="shrink-0 whitespace-nowrap rounded-full border border-teal-300 bg-white px-2.5 py-0.5 text-xs font-medium text-teal-900">
            {response.mode === "ai"
              ? "AI生成（たっちゃん監修）"
              : "たっちゃん基準エンジン"}
          </span>
        </div>
        <p className="mt-2 text-sm leading-relaxed text-stone-800">
          {note.acknowledgment}
        </p>
      </div>

      <section className="rounded-xl border border-stone-200 bg-stone-50/80 p-3.5">
        <h3 className="text-xs font-bold text-stone-700">いま大事にしたい軸</h3>
        <p className="mt-1.5 text-sm font-medium leading-relaxed text-stone-900">
          {note.coreValueAxis}
        </p>
      </section>

      <section>
        <h3 className="text-xs font-bold text-stone-700">見えている選択肢</h3>
        <ul className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {note.options.map((opt) => (
            <li
              key={opt.label.trim()}
              className="flex h-full flex-col rounded-xl border border-stone-200 bg-white p-3.5 last:odd:sm:col-span-2"
            >
              <h4 className="text-sm font-bold text-teal-900">{opt.label}</h4>
              <p className="mt-2 text-xs leading-relaxed text-stone-700">
                <span className="font-semibold text-emerald-800">良い点: </span>
                {opt.merit}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-stone-700">
                <span className="font-semibold text-amber-800">注意点: </span>
                {opt.caution}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-teal-200 bg-teal-50/50 p-3.5">
          <h3 className="text-xs font-bold text-teal-900">
            無理なく試せる小さな一歩
          </h3>
          <p className="mt-1.5 text-sm leading-relaxed text-stone-800">
            {note.tinyStep}
          </p>
        </div>
        <div className="rounded-xl border border-stone-200 bg-stone-50/70 p-3.5">
          <h3 className="text-xs font-bold text-stone-700">
            いったん手放していい思い込み
          </h3>
          <p className="mt-1.5 text-sm leading-relaxed text-stone-800">
            {note.letGoBelief}
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5">
        <h3 className="text-xs font-bold text-emerald-900">
          たっちゃんからの一言
        </h3>
        <p className="mt-1.5 text-sm leading-relaxed text-stone-800">
          {note.counselorAdvice}
        </p>
      </div>

      {highDistress ? (
        <aside className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-sm leading-relaxed text-amber-950">
          <p className="font-semibold">
            いまはかなり消耗している状態かもしれません。無理に答えを出さず、まずは休むこと・身近な人や専門窓口を頼ることを最優先にしてください。
          </p>
          <p className="mt-1 text-xs text-amber-900">
            ※ 医療・心理診断・法律・金融の専門助言ではありません。
          </p>
          <ul className="mt-2 list-disc space-y-1.5 pl-5 text-xs leading-relaxed">
            <li>
              よりそいホットライン（24時間・無料）:{" "}
              <a
                href="tel:0120279338"
                className="font-semibold underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-800"
              >
                0120-279-338
              </a>
              （岩手・宮城・福島からは{" "}
              <a
                href="tel:0120279226"
                className="font-semibold underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-800"
              >
                0120-279-226
              </a>
              ）
            </li>
            <li>
              こころの健康相談統一ダイヤル:{" "}
              <a
                href="tel:0570064556"
                className="font-semibold underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-800"
              >
                0570-064-556
              </a>
            </li>
            <li>
              危険や緊急性を感じる場合は、迷わず{" "}
              <a
                href="tel:110"
                className="font-semibold underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-800"
              >
                110
              </a>{" "}
              ・{" "}
              <a
                href="tel:119"
                className="font-semibold underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-800"
              >
                119
              </a>{" "}
              または最寄りの医療機関へ連絡してください。
            </li>
          </ul>
        </aside>
      ) : (
        <p className="rounded-xl border border-stone-200 bg-stone-50 p-3.5 text-xs leading-relaxed text-stone-600">
          {note.safetyNotice}
        </p>
      )}
    </article>
  );
}
