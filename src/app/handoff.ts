/** Text one tool passes to another, held until the other one takes it. */
import { navigate } from "./router";

let forCompare: string | null = null;

export function sendToCompare(text: string) {
  forCompare = text;
  navigate("/diff");
}

export function takeForCompare() {
  const text = forCompare;
  forCompare = null;
  return text;
}
