import { RefreshCw, TriangleAlert, UserX } from "lucide-react";
import TOTLogoutButton from "@/components/TOTLogoutButton";
import { Btn } from "@/components/kit";

/** Shown when the trainee's data can't be loaded, instead of a 500 or somebody else's data. */
export default function TraineeLoadError({ error = "load_failed", retryHref = "/dashboard" }) {
  const notFound = error === "not_found";
  const Icon = notFound ? UserX : TriangleAlert;
  return (
    <div className="k-card mx-auto mt-6 max-w-xl px-6 py-10 text-center">
      <Icon aria-hidden className="mx-auto size-9 text-bad" strokeWidth={1.7} />
      <h1 className="k-h2 mt-4">{notFound ? "আপনার অ্যাকাউন্ট পাওয়া যায়নি" : "তথ্য দেখানো যাচ্ছে না"}</h1>
      <p className="mx-auto mt-1.5 max-w-md text-ink-2">
        {notFound
          ? "লগআউট করে আবার লগইন করুন। তাতেও না হলে নিচের হেল্পলাইনে জানান।"
          : "সার্ভারের সাথে সংযোগে সমস্যা হচ্ছে। একটু পর আবার চেষ্টা করুন। সমস্যা চলতে থাকলে নিচের হেল্পলাইনে জানান।"}
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
        {!notFound && (
          <Btn v="p" icon={RefreshCw} href={retryHref} prefetch={false}>
            আবার চেষ্টা করুন
          </Btn>
        )}
        <TOTLogoutButton />
      </div>
    </div>
  );
}
