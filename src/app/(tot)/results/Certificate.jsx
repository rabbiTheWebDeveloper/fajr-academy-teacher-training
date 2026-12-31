import { formatDate, formatDateEn, toBn } from "../_shared/format";

const PRINT_CSS = `
@media print {
  @page { size: A4 landscape; margin: 10mm; }
  body * { visibility: hidden !important; }
  #certificate, #certificate * { visibility: visible !important; }
  #certificate { position: fixed; left: 0; top: 0; width: 100%; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
}`;

/** The official certificate, on paper white in every theme. Printing the page prints only this. */
export default function Certificate({ name, traineeId, course, grade, score, status, number, date, evaluator, institute }) {
  return (
    <div id="certificate" className="rounded-md border border-[#d9c48e] bg-[#fff] p-2.5 text-[#17213f]">
      <style>{PRINT_CSS}</style>
      <div className="rounded-[3px] border-2 border-[#e5aa2f] px-5 pb-5 pt-6 text-center sm:px-8">
        <div lang="ar" className="text-sm text-[#4d5874]">
          بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/fajr-logo.png" alt={institute} className="mx-auto mt-3 size-[52px] rounded-[10px] object-cover" />
        <h2 className="mt-2.5 text-[1.625rem] font-bold leading-tight">সনদপত্র</h2>
        <p className="text-sm text-[#4d5874]">{status === "hired" ? "Certificate of Excellence" : "Certificate of Achievement"}</p>
        <p className="mt-3 text-sm text-[#4d5874]">এই মর্মে জানানো যাচ্ছে যে</p>
        <p className="text-[1.75rem] font-bold leading-[1.45] text-[#2a4bc0]">{name}</p>
        <p className="text-sm text-[#4d5874]">সফলভাবে কুরআন টিচার ট্রেনিং (TOT) সম্পন্ন করেছেন{course ? `, ${course}` : ""}</p>
        <p className="mx-auto mt-2 max-w-md text-[0.8125rem] leading-snug text-[#4d5874]">
          has successfully completed the Training of Trainers evaluation in Tajweed, Child Psychology and Pedagogy, Digital Classroom Management and Live Micro-Teaching.
        </p>
        <div className="mt-5 grid grid-cols-2 gap-6 text-[0.8125rem]">
          {[
            [evaluator, "মূল্যায়নকারী প্রশিক্ষক"],
            [institute, "কোর্স ডিরেক্টর"],
          ].map(([who, role]) => (
            <div key={role}>
              <div className="border-b border-[#b9c1d3] pb-1 font-semibold">{who}</div>
              <div className="pt-1 text-[#4d5874]">{role}</div>
            </div>
          ))}
        </div>
        <div className="mt-5 flex flex-wrap justify-between gap-x-5 gap-y-1 border-t border-[#ebddb8] pt-3 text-[0.8125rem] text-[#4d5874]">
          <span>
            গ্রেড <b className="font-bold text-[#17213f]">{grade}</b>, নম্বর <b className="font-bold text-[#17213f]">{toBn(score)}</b>
          </span>
          <span>{number}</span>
          <span title={formatDateEn(date)}>{formatDate(date)}</span>
          <span>{traineeId}</span>
        </div>
      </div>
    </div>
  );
}
