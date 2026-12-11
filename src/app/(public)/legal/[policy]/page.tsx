import { notFound } from 'next/navigation';

const POLICY_COPY: Record<string, { title: string; body: string[] }> = {
  terms: {
    title: 'Terms & Conditions',
    body: [
      'QUICKORA operates as an Indian multi-vendor quick commerce marketplace facilitating transactions between verified independent sellers and buyers.',
      'All prices displayed in INR (₹) include applicable Indian GST unless noted otherwise, with Tax Invoices issued per seller consignment.',
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    body: [
      'We collect only essential identity, mobile OTP verification, and delivery location data required to fulfill hyperlocal orders and meet Indian tax compliance.',
      'Sensitive credentials, passwords, and payment details are never stored in plaintext or exposed to unauthorized portals.',
    ],
  },
  'refund-policy': {
    title: 'Refund & Return Policy',
    body: [
      'Prepaid orders cancelled prior to dark-store pickup are refunded automatically to the original Razorpay payment instrument.',
      'Perishable produce damaged or missing on arrival is eligible for instant support review, replacement, or refund.',
    ],
  },
  'delivery-policy': {
    title: 'Delivery Policy',
    body: [
      'Deliveries are routed from serviceable neighborhood dark stores within configured radius bounds. Orders above ₹199 qualify for free express delivery.',
      'Every order handover requires customer Delivery OTP verification for security.',
    ],
  },
};

export default async function PolicyPage({ params }: { params: Promise<{ policy: string }> }) {
  const { policy } = await params;
  const content = POLICY_COPY[policy];
  if (!content) notFound();

  return (
    <div className="mx-auto max-w-3xl space-y-4 px-4 py-12 sm:px-6">
      <h1 className="font-display text-3xl font-extrabold">{content.title}</h1>
      {content.body.map((p, i) => (
        <p key={i} className="leading-relaxed text-muted-foreground">
          {p}
        </p>
      ))}
    </div>
  );
}
