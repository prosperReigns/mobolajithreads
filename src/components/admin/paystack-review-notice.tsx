export function PaystackReviewNotice({ failureReason, transactionId }: { failureReason: string | null; transactionId: string | null }) {
  return <div className="mt-2 border border-[#d8c5a6] bg-[#fffaf0] p-3 text-xs">
    <p className="font-semibold text-[#795a2d]">Manual reconciliation required</p>
    <p className="mt-1">Do not fulfil the order or start tailoring production until the payment is reconciled in the Paystack dashboard.</p>
    {transactionId && <p className="mt-1">Paystack transaction ID: {transactionId}</p>}
    {failureReason && <p className="mt-1">Reason: {failureReason}</p>}
  </div>;
}
