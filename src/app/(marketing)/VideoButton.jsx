"use client";

import { useState } from "react";
import { Play } from "lucide-react";
import { Btn } from "@/components/kit";
import Modal from "@/components/panel/Modal";

/** Opens a YouTube short in a dialog. YouTube is only loaded after the click. */
export default function VideoButton({ videoId, title, className }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Btn size="lg" icon={Play} onClick={() => setOpen(true)} className={className}>
        ভিডিও
      </Btn>
      {open && (
        <Modal title={title} onClose={() => setOpen(false)} width="max-w-[400px]">
          <iframe
            src={`https://www.youtube.com/embed/${videoId}?autoplay=1&rel=0&playsinline=1`}
            title={title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            className="mx-auto aspect-[9/16] max-h-[72dvh] w-full rounded-xl border-0 bg-navy"
          />
        </Modal>
      )}
    </>
  );
}
