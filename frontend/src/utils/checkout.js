// Razorpay's payment window, loaded only when someone is about to pay.
export const loadCheckout = () => new Promise((ok, no) => {
  if (window.Razorpay) return ok();
  const s = document.createElement("script"); s.src = "https://checkout.razorpay.com/v1/checkout.js"; s.onload = ok; s.onerror = no; document.body.appendChild(s);
});
