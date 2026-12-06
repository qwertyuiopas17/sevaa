import { DEMO_REGISTRY_KEY, hmacHex } from './hmac'

// shortcut: skips Saturdays and Sundays only, not bank holidays; use the RBI holiday list for a real deadline.
export function addWorkingDays(from: Date, days: number): Date {
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate())
  let left = days
  while (left > 0) {
    d.setDate(d.getDate() + 1)
    if (d.getDay() !== 0 && d.getDay() !== 6) left--
  }
  return d
}

// Certificate code: the registry signs deed + exposure window, so a bank can check the certificate wasn't edited.
export async function certCode(deed: string, from: string, to: string, key = DEMO_REGISTRY_KEY): Promise<string> {
  const h = await hmacHex(key, `${deed}|${from}|${to}`)
  return h.slice(0, 16).toUpperCase().match(/.{4}/g)!.join('-')
}

export const verifyCert = async (deed: string, from: string, to: string, code: string) =>
  (await certCode(deed, from, to)) === code.trim().toUpperCase()

export type Lang = 'en' | 'bn' | 'hi'
export type LetterFields = {
  name: string
  bank: string
  account: string
  amount: string
  date: string
  deed: string
  from: string
  to: string
  code: string
  onTime: boolean
  today: string
}

// Complaint to the bank under RBI/2017-18/15 (6 Jul 2017): zero liability for a third-party breach reported within 3 working days.
export function letter(lang: Lang, f: LetterFields): string {
  const L = {
    en: () => `To
The Branch Manager, ${f.bank}

Subject: Unauthorised AePS withdrawal of Rs ${f.amount} on ${f.date}: request for reversal (zero liability)

Sir / Madam,

I, ${f.name}, hold account no. ending ${f.account} with your bank. On ${f.date}, Rs ${f.amount} was withdrawn from my account through the Aadhaar Enabled Payment System (AePS). I did not make or authorise this withdrawal.

My fingerprints were publicly downloadable from the state registration portal, in deed ${f.deed}, from ${f.from} to ${f.to}. Registry exposure certificate code: ${f.code}. This is a third-party breach: the fault lies neither with me nor with the bank.

Under RBI circular RBI/2017-18/15 dated 6 July 2017 (Limiting Liability of Customers in Unauthorised Electronic Banking Transactions), I am reporting this ${f.onTime ? 'within three working days' : 'as soon as I came to know of it'} and request:
1. Reversal (shadow credit) of Rs ${f.amount} within 10 working days.
2. Immediate disabling of AePS debits on my account.
3. A written acknowledgement of this complaint with date and time.

I have also reported this at cybercrime.gov.in / helpline 1930.

Yours faithfully,
${f.name}
Date: ${f.today}`,
    bn: () => `প্রতি
শাখা ব্যবস্থাপক, ${f.bank}

বিষয়: ${f.date} তারিখে Rs ${f.amount} অননুমোদিত AePS উত্তোলন: টাকা ফেরতের আবেদন (শূন্য দায়)

মহাশয় / মহাশয়া,

আমি, ${f.name}, আপনার ব্যাংকে ${f.account} দিয়ে শেষ হওয়া অ্যাকাউন্টের মালিক। ${f.date} তারিখে আধার এনেবলড পেমেন্ট সিস্টেম (AePS)-এর মাধ্যমে আমার অ্যাকাউন্ট থেকে Rs ${f.amount} তোলা হয়েছে। এই উত্তোলন আমি করিনি এবং অনুমতিও দিইনি।

আমার আঙুলের ছাপ রাজ্যের নিবন্ধন পোর্টালে দলিল ${f.deed}-এ ${f.from} থেকে ${f.to} পর্যন্ত প্রকাশ্যে ডাউনলোড করা যেত। রেজিস্ট্রি সার্টিফিকেট কোড: ${f.code}। এটি তৃতীয় পক্ষের তথ্য ফাঁস: দোষ আমার বা ব্যাংকের নয়।

RBI সার্কুলার RBI/2017-18/15 (৬ জুলাই ২০১৭) অনুযায়ী আমি ${f.onTime ? 'তিন কার্যদিবসের মধ্যে' : 'জানার সঙ্গে সঙ্গে'} জানাচ্ছি এবং অনুরোধ করছি:
১. ১০ কার্যদিবসের মধ্যে Rs ${f.amount} ফেরত (শ্যাডো ক্রেডিট)।
২. আমার অ্যাকাউন্টে AePS উত্তোলন অবিলম্বে বন্ধ করা।
৩. তারিখ ও সময়সহ এই অভিযোগের লিখিত প্রাপ্তিস্বীকার।

আমি cybercrime.gov.in / হেল্পলাইন 1930-এও অভিযোগ করেছি।

বিনীত,
${f.name}
তারিখ: ${f.today}`,
    hi: () => `सेवा में
शाखा प्रबंधक, ${f.bank}

विषय: ${f.date} को Rs ${f.amount} की अनधिकृत AePS निकासी: राशि वापसी का अनुरोध (शून्य देयता)

महोदय / महोदया,

मैं, ${f.name}, आपके बैंक में ${f.account} पर समाप्त होने वाले खाते का धारक हूँ। ${f.date} को आधार इनेबल्ड पेमेंट सिस्टम (AePS) से मेरे खाते से Rs ${f.amount} निकाले गए। यह निकासी मैंने न की है, न इसकी अनुमति दी है।

मेरी उंगलियों के निशान राज्य पंजीकरण पोर्टाल पर दस्तावेज़ ${f.deed} में ${f.from} से ${f.to} तक सार्वजनिक रूप से डाउनलोड किए जा सकते थे। रजिस्ट्री प्रमाणपत्र कोड: ${f.code}। यह तृतीय पक्ष द्वारा डेटा उल्लंघन है: गलती न मेरी है, न बैंक की।

RBI परिपत्र RBI/2017-18/15 (6 जुलाई 2017) के अनुसार मैं यह ${f.onTime ? 'तीन कार्य दिवसों के भीतर' : 'जानकारी मिलते ही'} सूचित कर रहा/रही हूँ और अनुरोध करता/करती हूँ:
1. 10 कार्य दिवसों में Rs ${f.amount} की वापसी (शैडो क्रेडिट)।
2. मेरे खाते पर AePS निकासी तुरंत बंद की जाए।
3. तारीख और समय सहित इस शिकायत की लिखित पावती।

मैंने cybercrime.gov.in / हेल्पलाइन 1930 पर भी शिकायत दर्ज की है।

भवदीय,
${f.name}
तारीख: ${f.today}`,
  }
  return L[lang]()
}
