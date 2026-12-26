import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Fullscreen } from "@/components/Fullscreen";
import { buttonVariants } from "@/components/ui/button";

function Escutcheon() {
  return <svg className="crest" viewBox="0 0 212 56" fill="none" stroke="currentColor" aria-hidden="true">
    <path d="M0 28h76m60 0h76M80 28l5-3 5 3-5 3zM122 28l5-3 5 3-5 3z" />
    <path d="M106 2q2 15 14 26-12 11-14 26-2-15-14-26 12-11 14-26Z" />
    <path d="M104.5 27a3.5 3.5 0 1 1 3 0l1.8 9h-6.6Z" fill="currentColor"/>
  </svg>;
}

export const metadata={title:"After You",description:"A first-person psychological horror puzzle."};

export default function TitleScreen() {
  return <main className="stage title-screen">
    <Image className="backdrop" src="/art/threshold.png" alt="" fill preload sizes="100vw" />
    <div className="shade" />
    <div className="cover">
      <Escutcheon />
      <h1>After <span>You</span></h1>
      <p className="epigraph">Mum always stood a little too far<br/>to the left in photographs.</p>
      <Link prefetch={false} href="/game" className={buttonVariants()}>Begin the story <ArrowRight size={19} strokeWidth={1.25}/></Link>
    </div>
    <footer className="bottom"><span>Chapter I <i/> 0.6.0</span><Fullscreen /></footer>
  </main>;
}
