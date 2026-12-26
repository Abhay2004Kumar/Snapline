import type {Viewport} from "next";
import Snapline from "./Snapline";

export const viewport:Viewport={width:"device-width",initialScale:1,viewportFit:"cover",themeColor:"#080e22"};

export default function Page(){
  return <Snapline/>;
}
