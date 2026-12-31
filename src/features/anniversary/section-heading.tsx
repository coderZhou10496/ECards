export function SectionHeading({
  eyebrow,
  index,
  title,
  intro,
  align = "left",
}: {
  eyebrow: string;
  index: string;
  title: string;
  intro?: string;
  align?: "left" | "center";
}) {
  const centered = align === "center";
  return (
    <header className={centered ? "mx-auto max-w-2xl text-center" : "max-w-3xl"}>
      <div
        className={`flex items-center gap-3 text-[10px] tracking-[0.3em] text-[#9d6b59] ${
          centered ? "justify-center" : ""
        }`}
      >
        <span className="font-serif text-[11px] tracking-[0.18em] text-[#b98b6d]">{index}</span>
        <span aria-hidden className="h-px w-7 bg-[#d7bea6]" />
        <span>{eyebrow}</span>
      </div>
      <h2
        className={`mt-4 font-serif text-[1.7rem] leading-[1.42] font-medium tracking-[0.02em] text-[#2f2620] sm:text-[2.15rem] ${
          centered ? "mx-auto" : ""
        }`}
      >
        {title}
      </h2>
      {intro ? (
        <p
          className={`mt-5 font-serif text-[14px] leading-8 text-[#6e5b4c] sm:text-[15px] sm:leading-9 ${
            centered ? "mx-auto max-w-2xl" : "max-w-2xl"
          }`}
        >
          {intro}
        </p>
      ) : null}
    </header>
  );
}
