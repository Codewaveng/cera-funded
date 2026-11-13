// Draft legal copy for layout purposes. Must be reviewed by qualified counsel before launch.
export const LEGAL = {
  terms: {
    title: 'Terms of Service',
    updated: 'November 13, 2026',
    sections: [
      ['1. About these terms', ['These Terms govern your use of the Cera Funded website, dashboard and evaluation services (the “Services”). By creating an account or purchasing a challenge, you agree to these Terms.']],
      ['2. Nature of the Services', ['Cera Funded provides trading evaluations on simulated accounts. No real capital is allocated to you and no trades are placed in live markets on your behalf. Any reward you receive is a performance fee paid from Cera Funded’s own funds.', 'Cera Funded is not a broker, does not accept deposits and does not provide investment advice.']],
      ['3. Eligibility', ['You must be at least 18 years old, have full legal capacity, and not be resident in a restricted jurisdiction. You may hold one Cera Funded profile only.']],
      ['4. Challenge fees', ['Fees are charged once per challenge and are non refundable once trading has begun, except as described in the Refund Policy. On 1 Step and 2 Step plans, the fee is reimbursed with your first funded reward.']],
      ['5. Trading rules and fair play', ['You must follow the Trading Rules in force at the time of purchase. Prohibited practices, including latency arbitrage, tick scalping, account sharing, hedging across accounts or firms, and exploiting platform errors, may lead to account termination and forfeiture of rewards.']],
      ['6. Rewards', ['Rewards are calculated on closed simulated profit and are subject to KYC, our fair play review and the profit split of your plan. We may withhold a reward while a review is ongoing.']],
      ['7. Termination', ['We may suspend or close an account that breaches these Terms. You may close your account at any time from Settings.']],
      ['8. Liability', ['To the extent permitted by law, our total liability to you is limited to the fees you paid in the 12 months before the claim.']],
      ['9. Changes', ['We may update these Terms. Material changes will be notified by email and in the dashboard at least 7 days in advance.']],
      ['10. Contact', ['Questions about these Terms: legal@cerafunded.com.']],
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
      ['After you trade', ['Once any trade is placed, the fee is non refundable. On 1 Step and 2 Step plans, it is reimbursed with your first funded reward.']],
      ['Failed or breached accounts', ['Breached accounts are not refunded. You may be offered a discounted reset from the dashboard.']],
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
