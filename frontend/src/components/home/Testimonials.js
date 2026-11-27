import { TESTIMONIALS } from "@/constants/home";

export default function Testimonials() {
  return (
    <section className="py-[50px]">
      <div className="sf-container">
        <h2 className="mx-auto w-fit text-center font-display text-[45px] tracking-[2.48px] text-suitegolden uppercase max-[601px]:text-[30px]">
          SEE WHAT OTHER SUITEFINDER USERS HAVE TO SAY
        </h2>
        <div className="mt-[65px] grid w-full grid-cols-3 gap-[30px] max-[1025px]:mt-[35px] max-[1025px]:grid-cols-1">
          {TESTIMONIALS.map((item, index) => (
            <div
              key={item.name}
              className={`bg-white p-[25px] text-center transition-all duration-300 max-[1025px]:scale-90 ${
                index === 1 ? "shadow-[0_3px_6px_#D0B762]" : "scale-[0.8] shadow-[0_3px_6px_rgb(0_0_0/0.16)]"
              }`}
            >
              <p className="text-sm leading-7">
                <em>&quot; </em> {item.text}
                <em>&quot;</em>
              </p>
              <div>
                <img src={item.photo} alt={item.name} loading="lazy" className="mr-2.5 h-10 w-10 rounded-full object-cover" />
                <span className="text-xl leading-[1.1] font-semibold">{item.name}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
