"use client";

import { useFormStatus } from "react-dom";
import Loader from "@/components/Loader";

// Put inside a <form>: shows the loader while its server action runs (and while the redirect after it loads).
export default function Pending() {
  const { pending } = useFormStatus();
  return pending ? <Loader /> : null;
}
