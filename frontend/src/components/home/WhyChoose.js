import { REASONS } from "@/constants/home";

export default function WhyChoose() {
  return (
    <section className="py-[100px]">
      <div className="sf-container">
        <div className="mx-auto mb-[60px] w-[70%] max-[1025px]:w-[95%]">
          <h2 className="mx-auto w-fit text-center font-display text-[45px] tracking-[2.48px] text-suitegolden uppercase max-[601px]:text-[30px]">
            WHY CHOOSE SUITEFINDER?
          </h2>
          <p className="mt-5 text-center text-[22px] leading-[35px] font-light text-suitegolden">
            Many cities have dozens of salon suite locations vying for your business. How to choose? We built SuiteFinder to help
            simplify the process of choosing the best salon suite for you.
          </p>
        </div>
        <div className="flex flex-wrap justify-between">
          {REASONS.map((reason) => (
            <div key={reason.image} className="mb-[30px] flex w-[48%] flex-wrap justify-between">
              <img src={reason.image} alt={reason.alt} loading="lazy" className="mb-[15px] h-10 w-10" />
              <p className="w-[90%] text-base leading-normal">{reason.text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
