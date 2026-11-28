// Draft legal copy for layout purposes. Must be reviewed by qualified counsel before launch.
export const LEGAL = {
  terms: {
    title: 'Terms of Service',
    updated: 'November 28, 2026',
    sections: [
      ['1. About these terms', ['These Terms govern your use of the Cera Funded website, dashboard and evaluation services (the “Services”). By creating an account or purchasing a challenge, you agree to these Terms. Nigerian law governs these Terms.']],
      ['2. Nature of the Services', ['All challenge and funded accounts are simulated trading accounts. No real capital is allocated to you and no trades are placed in live markets on your behalf. Rewards are performance-based payments made by Cera Funded under these Terms. Selected funded traders may, at our discretion, be invited to trade live capital under a separate agreement.', 'Cera Funded is not a broker, does not accept client deposits for trading and does not provide investment advice.']],
      ['3. Eligibility', ['You must be at least 18 years old, have full legal capacity, and not be resident in a restricted jurisdiction. One person, one identity: you may hold one Cera Funded profile only. The combined starting balance of your live accounts may not exceed ₦10,000,000.']],
      ['4. Challenge fees', ['Fees are charged once per challenge and are non refundable once trading has begun, except as described in the Refund Policy. There are no free resets.']],
      ['5. Trading rules', ['Every account, evaluation and funded, is subject to a 20% pure trailing drawdown: the floor starts at 80% of the starting balance and follows the highest equity, including floating profit and loss, only ever moving up. If equity touches or falls below the floor, the account is closed immediately. There is no daily loss limit, time limit, minimum trading days, consistency rule or inactivity rule. Profit targets: 1 Step 10%; 2 Step 10% then 8%; Instant none.']],
      ['6. Prohibited activities', ['The following lead to an immediate permanent ban and forfeiture of any pending profits: multiple identities or multi-accounting; account passing or sharing; latency arbitrage or HFT exploitation; intentional extreme gambling such as martingale or all-in trading designed to pass or blow accounts; exploiting platform errors, price feed gaps or technical glitches; and coordinated abuse across multiple accounts. Normal trading styles, including aggressive scalping, news trading and EAs, are allowed.']],
      ['7. Rewards and payouts', ['The first payout is available 14 calendar days after funding once the account is at least 10% in profit. Further payouts are available on demand, at most every 7 days, processed in 1 to 3 business days. The profit split is 80% to you, rising to 90% after 3 successful payouts. The minimum payout is ₦5,000. KYC must be completed before your first payout. We may withhold a reward while a fair play review is ongoing.']],
      ['8. Termination', ['We may suspend or close an account that breaches these Terms. You may close your account at any time from Settings.']],
      ['9. Liability', ['To the extent permitted by law, our total liability to you is limited to the fees you paid in the 12 months before the claim.']],
      ['10. Changes', ['We may update these Terms and the Trading Rules. Material changes will be notified by email and in the dashboard at least 7 days in advance.']],
      ['11. Contact', ['Questions about these Terms: legal@cerafunded.com.']],
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    updated: 'November 13, 2026',
    sections: [
      ['What we collect', ['Account details (name, email, phone, country), identity documents for KYC, payment metadata, trading activity on your simulated accounts, and device and usage data.']],
      ['Why we collect it', ['To run your challenges, process payouts, meet anti money laundering obligations, prevent fraud, and improve the Services.']],
      ['Who we share it with', ['Identity verification providers, payment processors, trading platform providers and professional advisers, only as needed, under contract. We never sell personal data.']],
      ['How long we keep it', ['Account and KYC records are retained for at least 5 years after your last activity, as required by AML rules. Marketing data is deleted when you unsubscribe.']],
      ['Your rights', ['You can request access, correction, deletion or export of your data, and object to marketing, by emailing privacy@cerafunded.com. This includes rights under the Nigeria Data Protection Act 2023 and GDPR where applicable.']],
      ['Cookies', ['We use essential cookies to keep you signed in and optional analytics cookies that you can decline.']],
    ],
  },
  risk: {
    title: 'Risk Disclosure',
    updated: 'November 13, 2026',
    sections: [
      ['Simulated trading', ['All Cera Funded accounts are simulated. Performance on a simulated account does not guarantee similar results in live markets, where slippage, liquidity and execution differ.']],
      ['Leveraged products', ['Forex, CFDs and crypto derivatives are complex, leveraged instruments. Most retail traders lose money when trading them with real capital. Only trade with money you can afford to lose.']],
      ['Crypto volatility', ['Cryptocurrencies can move more than 10% in minutes and trade around the clock, including weekends.']],
      ['No advice', ['Nothing on this website is investment, tax or legal advice. Educational content is for information only.']],
    ],
  },
  refund: {
    title: 'Refund Policy',
    updated: 'November 13, 2026',
    sections: [
      ['Before you trade', ['You can request a full refund within 14 days of purchase if no trade has been placed on the account.']],
      ['After you trade', ['Once any trade is placed, the fee is non refundable.']],
      ['Failed or breached accounts', ['Breached accounts are not refunded and there are no free resets. You can start a new challenge at any time.']],
      ['How refunds are paid', ['Refunds go back to the original payment method within 5 to 10 business days.']],
    ],
  },
  'aml-kyc': {
    title: 'AML & KYC Policy',
    updated: 'November 13, 2026',
    sections: [
      ['Our commitment', ['Cera Funded does not tolerate money laundering, terrorist financing or fraud, and screens every rewarded trader.']],
      ['Identity verification', ['Before your first reward you must provide a valid government ID (passport, national ID / NIN slip, or driver’s licence), a live selfie and, where requested, proof of address dated within 3 months.']],
      ['Screening', ['We screen against international sanctions and PEP lists, and monitor payment and payout patterns.']],
      ['Payout destinations', ['Payouts are sent only to accounts or wallets in your own name. Third party payouts are not allowed.']],
      ['Record keeping', ['KYC and transaction records are kept for at least 5 years.']],
    ],
  },
  'restricted-countries': {
    title: 'Restricted Countries',
    updated: 'November 13, 2026',
    sections: [
      ['Who we cannot serve', ['Because of sanctions and local regulations, we do not accept customers resident in the following jurisdictions:']],
      ['List', ['Afghanistan, Belarus, Central African Republic, Cuba, Democratic Republic of the Congo, Iran, Iraq, Libya, Mali, Myanmar, North Korea, Russia, Somalia, South Sudan, Sudan, Syria, Venezuela, Yemen, and the Crimea, Donetsk and Luhansk regions. This list is a draft and must be confirmed by counsel.']],
      ['Changes', ['This list may change at any time. If your country is added, existing accounts may be closed with a pro rata refund of unused challenges.']],
    ],
  },
}

export const LEGAL_ORDER = ['terms', 'privacy', 'risk', 'refund', 'aml-kyc', 'restricted-countries']
