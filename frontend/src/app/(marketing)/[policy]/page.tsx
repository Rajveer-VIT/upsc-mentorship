import { notFound } from 'next/navigation';
import type { Metadata } from 'next';

const EMAIL = 'upscwitheshwar@gmail.com';
const UPDATED = '5 December 2026';

type Section = [heading: string, body: string];
const POLICIES: Record<string, { title: string; sections: Section[] }> = {
  terms: {
    title: 'Terms of Service',
    sections: [
      ['Acceptance', 'By using upscwitheshwar.com ("UPSC with Eshwar") you agree to these terms. If you do not agree, please do not use the website.'],
      ['Services', 'We provide UPSC mentorship programs, study plans, resources and a book store. Mentorship outcomes depend on your own effort; we do not guarantee selection in any examination.'],
      ['Accounts', 'You are responsible for keeping your login credentials confidential and for all activity under your account. Provide an accurate name, email and mobile number.'],
      ['Payments', 'All prices are in Indian Rupees (INR). Payments are processed securely by Razorpay. We never store your card or UPI details.'],
      ['Content', 'Study material, videos and documents shared in mentorship programs are for your personal use only and may not be copied, resold or redistributed.'],
      ['Digital books', 'Each PDF book is licensed to one buyer for personal study. The buyer’s mobile number is printed on every page. Sharing, uploading, reselling or removing the mark is not allowed and may lead to the licence being cancelled.'],
      ['Changes', 'We may update these terms from time to time. Continued use of the website after changes means you accept the updated terms.'],
      ['Governing law', 'These terms are governed by the laws of India. Disputes are subject to the jurisdiction of courts in Hyderabad, Telangana.'],
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    sections: [
      ['What we collect', 'Name, email, mobile number and order/payment references needed to provide mentorship and deliver books. When you download a free sample we also record which book you chose. Payment details are collected directly by Razorpay, not by us.'],
      ['How we use it', 'To create your account, deliver services and books, print your mobile number on the PDF books you buy (to license them to you), send order confirmations, invoices and important updates, and respond to your queries. We send promotional updates only if you opted in.'],
      ['Sharing', 'We share data only with service providers needed to run the service (Razorpay for payments, email providers). We never sell your data.'],
      ['Security', 'Passwords are stored hashed, connections are encrypted, and access to data is restricted to authorised staff.'],
      ['Your rights', `You can ask us to access, correct or delete your personal data by writing to ${EMAIL}.`],
    ],
  },
  refund: {
    title: 'Cancellation & Refund Policy',
    sections: [
      ['Digital books (PDF)', 'Our books are digital PDFs delivered instantly after payment, so orders cannot be cancelled once paid. Please download the free sample first to check the book.'],
      ['Digital books — problems', `If a PDF does not open, is incomplete, or you were charged twice, email ${EMAIL} within 7 days with your order number. We will fix the file or refund you in full.`],
      ['Mentorship plans', `Mentorship plans and study blueprints are digital services. Refund requests made within 48 hours of purchase, before any session or material is delivered, are fully refunded. After that, plans are non-refundable.`],
      ['Duplicate or failed payments', 'If money was debited but your order or plan was not confirmed, the amount is refunded automatically.'],
      ['Refund timeline', 'Approved refunds are credited to the original payment method within 5–7 working days, depending on your bank.'],
    ],
  },
  shipping: {
    title: 'Delivery Policy (Digital Books)',
    sections: [
      ['What we deliver', 'All books in our store are digital PDFs. Nothing is shipped by post or courier, and there are no delivery charges.'],
      ['Delivery time', 'Instant. As soon as your payment is confirmed, your books appear in My Orders, ready to download.'],
      ['How to download', 'Log in and open My Orders. You can download your books again at any time from the same page.'],
      ['Your personal copy', 'Each PDF is prepared for you with your mobile number printed on every page. The first download of a book can take a few seconds.'],
      ['Problems', `If a download fails or a file does not open, email ${EMAIL} with your order number and we will fix it.`],
      ['Invoice', 'Your invoice is available in My Orders right after payment.'],
    ],
  },
};

export const dynamicParams = false;
export function generateStaticParams() {
  return Object.keys(POLICIES).map((policy) => ({ policy }));
}

export async function generateMetadata({ params }: { params: Promise<{ policy: string }> }): Promise<Metadata> {
  const { policy } = await params;
  return { title: `${POLICIES[policy]?.title ?? 'Policy'} | UPSC with Eshwar` };
}

export default async function PolicyPage({ params }: { params: Promise<{ policy: string }> }) {
  const { policy } = await params;
  const p = POLICIES[policy];
  if (!p) notFound();

  return (
    <div className="min-h-screen bg-background pt-28 md:pt-32 pb-20">
      <article className="max-w-3xl mx-auto px-4 sm:px-6">
        <h1 className="text-3xl md:text-4xl font-serif font-bold text-navy">{p.title}</h1>
        <p className="mt-2 text-sm text-slate-500">Last updated: {UPDATED}</p>
        <div className="mt-8 space-y-6 rounded-2xl border border-slate-200 bg-white p-5 sm:p-8">
          {p.sections.map(([h, body]) => (
            <section key={h}>
              <h2 className="text-lg font-bold text-navy">{h}</h2>
              <p className="mt-1.5 text-slate-600 leading-relaxed">{body}</p>
            </section>
          ))}
          <p className="border-t border-slate-100 pt-6 text-sm text-slate-500">
            Questions? Email <a href={`mailto:${EMAIL}`} className="text-gold font-semibold">{EMAIL}</a>.
          </p>
        </div>
      </article>
    </div>
  );
}
