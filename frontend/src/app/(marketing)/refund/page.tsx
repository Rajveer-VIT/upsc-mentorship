import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Refund and Cancellation Policy | UPSC with Eshwar',
  description: 'Refund and cancellation rules for UPSC with Eshwar ebooks, Blueprints, Current Affairs Decoded and mentorship plans.',
  alternates: { canonical: 'https://www.upscwitheshwar.com/refund' },
};

const EMAIL = 'upscwitheshwar@gmail.com';

const TOC: [id: string, label: string][] = [
  ['s1', '1. Summary'],
  ['s2', '2. Why digital products are non-refundable'],
  ['s3', '3. How we decide whether a product was delivered'],
  ['s4', '4. Ebooks, Blueprints and current affairs plans'],
  ['s5', '5. Mentorship plans'],
  ['s6', '6. Payments, discounts and offers'],
  ['s7', '7. Double charges and failed payments'],
  ['s8', '8. How to ask for a refund or cancel a plan'],
  ['s9', '9. Chargebacks and payment disputes'],
  ['s10', '10. Printed books (if and when available)'],
  ['s11', '11. Changes to this policy'],
];

const SUMMARY: [product: React.ReactNode, refundIf: React.ReactNode, after: React.ReactNode][] = [
  [<><b>Ebooks</b> (all Book A and Book B titles)</>, <>The ebook was never delivered (see Section 3), and we cannot give you working access within 72 hours of your complaint</>, 'Non-refundable once delivered'],
  [<><b>Prelims Blueprint</b> and <b>Mains Mastery Blueprint</b></>, 'Same as ebooks', 'Non-refundable once delivered'],
  [<><b>Current Affairs Decoded</b> and the <b>Monthly Current Affairs Magazine</b></>, 'Same as ebooks', 'Cancel any time to stop future payments. The current period is non-refundable'],
  [<><b>Sociology Mentorship Circle</b>, <b>Personal UPSC Mentorship</b>, <b>Intensive UPSC Mentorship</b></>, <>You ask within <b>48 hours</b> of payment <b>and</b> nothing has reached you from us yet: not even a WhatsApp message, call or material (minus gateway charge; see 5.1)</>, 'Cancel any time to stop future payments. The current period is non-refundable, except for sessions we fail to hold (Section 5.4)'],
  ['Double payment, or money debited but order not confirmed', 'Always refunded in full', '–'],
  ['Free diagnostic call, free samples, free resources', 'Free of charge, so nothing to refund', '–'],
];

const H2 = ({ id, children }: { id: string; children: React.ReactNode }) => (
  <h2 id={id} className="scroll-mt-28 mt-10 mb-3 font-serif text-2xl font-bold text-navy">{children}</h2>
);
const H3 = ({ id, children }: { id?: string; children: React.ReactNode }) => (
  <h3 id={id} className="scroll-mt-28 mt-6 mb-2 text-base font-bold text-emerald-700">{children}</h3>
);
const UL = ({ children }: { children: React.ReactNode }) => <ul className="list-disc space-y-1.5 pl-5">{children}</ul>;
const OL = ({ children }: { children: React.ReactNode }) => <ol className="list-decimal space-y-1.5 pl-5">{children}</ol>;

export default function RefundPolicyPage() {
  return (
    <div className="min-h-screen bg-background pt-28 md:pt-32 pb-20">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-gold">Policy</p>
        <h1 className="mt-2 text-3xl md:text-4xl font-serif font-bold text-navy">Refund and Cancellation Policy</h1>
        <p className="mt-3 max-w-3xl text-slate-600">
          Clear rules for every product on UPSC with Eshwar: ebooks, Blueprints, current affairs plans and mentorship. Please read this before you pay.
        </p>
        <p className="mt-3 text-sm text-slate-500">Effective from 5 December 2026 · Applies to every purchase on upscwitheshwar.com and through our official channels</p>

        <div className="mt-8 grid gap-8 lg:grid-cols-[240px_1fr]">
          <nav aria-label="On this page" className="hidden lg:block sticky top-28 self-start rounded-2xl border border-slate-200 bg-white p-4 text-sm">
            <p className="mb-2 font-bold text-navy">On this page</p>
            {TOC.map(([id, label]) => (
              <a key={id} href={`#${id}`} className="block py-1 text-slate-500 hover:text-navy">{label}</a>
            ))}
          </nav>

          <article className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 sm:p-8 text-slate-700 leading-relaxed space-y-3">
            <div className="rounded-xl border-l-4 border-emerald-600 bg-emerald-50 p-4">
              <b className="text-navy">A note from Eeswar</b>
              <p className="mt-1">
                UPSC with Eshwar was started to help aspirants, not to make money from them. Many of our resources are free, and our prices are kept as low as we can.
                But payment providers and Indian law require every platform to publish a clear refund policy, and clear rules also protect the time reserved for every
                student and the effort behind every book. So please read this as a fair agreement between us, written to be simple, honest and the same for everyone.
                If something here causes you a genuine problem, write to me. I will always listen.
              </p>
            </div>
            <p>
              This policy explains, plan by plan, when you can get a refund, when you can cancel, and how to ask. Please read it before you pay. By completing a payment,
              you confirm that you have read and accepted it, along with our <Link href="/terms" className="text-navy underline">Terms and Conditions</Link>.
            </p>

            <H2 id="s1">1. Summary</H2>
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full min-w-[640px] text-sm">
                <thead className="bg-navy text-left text-white">
                  <tr><th className="p-3 w-[30%]">Product</th><th className="p-3 w-[35%]">Refund is given only if</th><th className="p-3">After that</th></tr>
                </thead>
                <tbody>
                  {SUMMARY.map(([product, refundIf, after], i) => (
                    <tr key={i} className="border-t border-slate-200 align-top even:bg-slate-50">
                      <td className="p-3">{product}</td><td className="p-3">{refundIf}</td><td className="p-3">{after}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <H2 id="s2">2. Why digital products are non-refundable</H2>
            <p>Ebooks, Blueprints, current affairs material and magazines are digital files. Once a file reaches you, it cannot be returned, and it can be copied. To help you decide before paying, we give:</p>
            <UL>
              <li>a free sample of every ebook (cover, contents and the opening pages of Chapter 1),</li>
              <li>gallery images of the inside pages, and full contents on every product page,</li>
              <li>a free 15-minute diagnostic call to help you choose a mentorship plan.</li>
            </UL>
            <p>So refunds are not given for change of mind, buying the wrong product or the wrong edition, not liking the style or level of detail, a change in the UPSC syllabus or exam pattern, exam postponement, your exam result, or personal reasons.</p>

            <H2 id="s3">3. How we decide whether a product was delivered</H2>
            <p>All decisions on digital products are made from <b>our own system records</b>, not from screenshots or statements alone.</p>
            <OL>
              <li><b>Delivered</b> means that, after a successful payment, the product appeared in <b>My Orders</b> in your account <b>and</b> the access link was sent to the email (or WhatsApp number) you gave at checkout. Our delivery and download records are final.</li>
              <li>Your purchases stay in My Orders, so you can <b>download them again</b> at any time. Deleting a file, losing a phone, changing a device or forgetting a password does not count as non-delivery: log in and download again, or ask us for a fresh link.</li>
              <li>If our website or file server is slow or down, we will send you a working link or another copy. A refund is due <b>only</b> if we cannot give you working access within <b>72 hours</b> of your complaint.</li>
              <li>Problems with your own internet, device, storage or PDF reader are not grounds for a refund. We will gladly help you open the file.</li>
              <li>If you entered a wrong email or phone number at checkout, write to us from the correct one with your payment ID and we will deliver the product there. This is not grounds for a refund.</li>
            </OL>

            <H2 id="s4">4. Ebooks, Blueprints and current affairs plans</H2>
            <H3>4.1 Ebooks and Blueprints</H3>
            <UL>
              <li>All sales are final once the product is delivered as defined in Section 3.</li>
              <li><b>Bundles</b> (for example Book A + Book B) are one purchase. They are refunded only as a whole, and only if the bundle was not delivered. A single book from a bundle cannot be returned.</li>
              <li>Free updates and corrections to an edition you bought are sent at no extra cost and do not create a right to a refund.</li>
            </UL>
            <H3>4.2 Current Affairs Decoded and the Monthly Magazine</H3>
            <UL>
              <li>Each paid period runs for <b>30 days from the date of payment</b> (your billing period).</li>
              <li>Once a billing period has started, it is non-refundable, including weekly material and magazines already released.</li>
              <li>You can <b>cancel any time</b>. To stop the next payment, cancel at least <b>48 hours before</b> your next billing date. You keep access until the end of the period you paid for.</li>
              <li>If you cancelled at least 48 hours before the billing date and were still charged, that charge is refunded in full.</li>
              <li>Back issues released before you joined are not included unless the plan page says so.</li>
            </UL>

            <H2 id="s5">5. Mentorship plans</H2>
            <p>This covers the <b>Sociology Mentorship Circle</b>, <b>Personal UPSC Mentorship</b> and <b>Intensive UPSC Mentorship</b>. Seats are limited, and your mentor&apos;s time is reserved for you from the moment you pay. That is why the rules below are strict.</p>
            <H3 id="s5-1">5.1 Changed your mind before we start? (48-hour window)</H3>
            <p>If you change your mind after paying for a mentorship plan, email us <b>within 48 hours of your payment</b>. If your mentorship <b>has not started yet</b>, you get your money back, minus only the payment-gateway and bank charge (up to 3% of the amount).</p>
            <p>Your mentorship <b>has started</b> as soon as <b>anything from us reaches you</b>, for example:</p>
            <UL>
              <li>any WhatsApp message from us, even a welcome message, shown as delivered;</li>
              <li>an onboarding or mentorship call;</li>
              <li>your roadmap, study plan or any study material.</li>
            </UL>
            <p>From that moment, this 48-hour refund no longer applies. Only the automatic payment receipt and invoice do <b>not</b> count. If our WhatsApp messages could <b>not reach you</b> (for example, the number is not on WhatsApp or the message stays undelivered) and nothing else has reached you, your mentorship has not started and you remain eligible for this refund.</p>
            <div className="rounded-xl border-l-4 border-gold bg-amber-50 p-4">
              <b>Example.</b> You pay ₹4,999 for Personal UPSC Mentorship on Monday at 10 am and email us on Tuesday at 6 pm (within 48 hours).
              <br />• If nothing from us has reached you (no WhatsApp message delivered, no call, no material): you get ₹4,999 back, minus the gateway charge (about ₹118), so about <b>₹4,881</b>.
              <br />• If our welcome message on WhatsApp was delivered to you on Monday afternoon: your mentorship has started, so <b>no refund</b> is due, even though you are still within 48 hours.
            </div>
            <H3>5.2 After mentorship starts</H3>
            <UL>
              <li>Each billing period runs for <b>30 days from the date of payment</b>.</li>
              <li>Once anything has been delivered in a billing period, the fee for that period is <b>non-refundable</b>, whether or not you use all the calls, support or reviews.</li>
              <li>You can <b>cancel any time</b>. Cancel at least <b>48 hours before</b> your next billing date to stop the next payment. Your plan continues until the end of the period you paid for.</li>
              <li>Calls, answer reviews and WhatsApp support not used within a billing period <b>do not carry forward</b> and are not refunded.</li>
              <li>We do not offer a pause. You can cancel and join again later, subject to seat availability and the price at that time.</li>
            </UL>
            <H3>5.3 Rescheduling by you</H3>
            <UL>
              <li>You can reschedule a call by giving at least <b>12 hours&apos; notice</b> on WhatsApp or email. The new slot must fall within the same billing period.</li>
              <li>A call cancelled with less than 12 hours&apos; notice, or missed without notice, <b>counts as delivered</b>.</li>
              <li>If you join late, the call still ends at its scheduled time. If you do not join within <b>15 minutes</b>, it counts as a missed call.</li>
            </UL>
            <H3>5.4 Sessions we cannot hold</H3>
            <UL>
              <li>If your mentor cancels or misses a call, we will hold a make-up call within <b>14 days</b>, even if that falls in your next billing period.</li>
              <li>If we cannot hold the make-up call and you are leaving the programme, we refund that call&apos;s share of the fee: <b>fee for the period ÷ number of calls included in your plan for that period</b>. Only missed calls are refunded this way, never the whole fee.</li>
              <li>If we have to end your mentorship early for reasons on our side, we refund the unused share of the current period, calculated the same way.</li>
            </UL>
            <H3>5.5 Changing plans</H3>
            <UL>
              <li><b>Upgrade:</b> possible any time, subject to seats. You pay the difference for the days left in the current period.</li>
              <li><b>Downgrade:</b> takes effect from your next billing date. There is no refund for the current period.</li>
            </UL>
            <H3>5.6 Conduct</H3>
            <p>Mentorship may be ended <b>without any refund</b> if a student shares or resells paid material, records calls without permission, is abusive to the mentor or other students, or breaks our Terms and Conditions.</p>

            <H2 id="s6">6. Payments, discounts and offers</H2>
            <UL>
              <li>Where a refund is due, it is limited to the <b>amount you actually paid</b>, after any discount, coupon or offer.</li>
              <li>Coupons, cashback, referral credits and free bonuses have no cash value and are not refunded.</li>
              <li>Price drops, sales or new offers after your purchase do not entitle you to a refund of the difference.</li>
              <li>If a product was bought on a third-party platform (for example a marketplace), that platform&apos;s refund rules apply.</li>
            </UL>

            <H2 id="s7">7. Double charges and failed payments</H2>
            <p>If you were charged twice for the same order, or money left your account but your order or plan was not confirmed, the full amount is refunded. Failed payments are usually reversed automatically by your bank or the payment gateway within 5–7 working days. If not, write to us with your payment ID.</p>

            <H2 id="s8">8. How to ask for a refund or cancel a plan</H2>
            <OL>
              <li>Email <a href={`mailto:${EMAIL}?subject=Refund%20request`} className="font-semibold text-navy underline">{EMAIL}</a> with the subject <b>&quot;Refund request&quot;</b> or <b>&quot;Cancel plan&quot;</b>.</li>
              <li>Include your name, the email and phone number used to pay, the payment or order ID, the product or plan, and the reason.</li>
              <li>Write within <b>7 days</b> of the problem. Requests after that may not be accepted.</li>
              <li>We reply within <b>2 working days</b>.</li>
              <li>Approved refunds are sent to the <b>original payment method</b> (UPI, card, net banking or wallet) within <b>7 working days</b>. Your bank may take a few more days to show it. We do not refund in cash or to a different account.</li>
            </OL>

            <H2 id="s9">9. Chargebacks and payment disputes</H2>
            <p>Please contact us before raising a dispute with your bank or card issuer; most problems are solved within a day. If a dispute is raised for a product or service that was delivered or used, we will share our delivery, download and session records with the bank and the payment gateway. Access to the account may be suspended while the dispute is open.</p>

            <H2 id="s10">10. Printed books (if and when available)</H2>
            <p>A printed book order can be cancelled for a full refund before it ships. If a book arrives damaged or wrong, email us within <b>7 days</b> of delivery with photos and the order number, and we will replace it. If a replacement is not possible, we refund the price of the book.</p>

            <H2 id="s11">11. Changes to this policy</H2>
            <p>We may update this policy from time to time. The date at the top shows the current version. The version in force on the day you paid applies to that purchase.</p>

            <div className="mt-8 rounded-xl border-l-4 border-emerald-600 bg-emerald-50 p-4">
              <b className="text-navy">Contact and grievances</b>
              <p className="mt-1">
                UPSC with Eshwar · Hyderabad, Telangana, India<br />
                Email: <a href={`mailto:${EMAIL}`} className="text-navy underline">{EMAIL}</a> · Phone/WhatsApp: <a href="tel:+919160912913" className="text-navy underline">+91 91609 12913</a> (Mon–Sat, 10 am–6 pm IST)<br />
                Grievance Officer: Eeswar Ramisetti, {EMAIL}. Complaints are acknowledged within 48 hours and resolved within 30 days.
              </p>
              <p className="mt-2 text-xs text-slate-500">Nothing in this policy limits any right you have under the Consumer Protection Act, 2019 or other Indian law.</p>
            </div>
          </article>
        </div>
      </div>
    </div>
  );
}
