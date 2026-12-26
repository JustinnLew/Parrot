import QuickTranslate from "./QuickTranslate";

export default function Home({ visible }: { visible: boolean }) {



  return (
    <div className={`relative flex min-h-0 flex-1 flex-col px-4 pb-2 pt-1 ${visible ? "" : "hidden"}
    overflow-y-scroll scroll-glass`}>
      <QuickTranslate/>
    </div>
  );
}