"use client";

import { useState } from "react";

type Language = "en" | "bn";

interface FeatureGuideItem {
  id: string;
  screenshot: string;
  en: { title: string; summary: string; steps: string[] };
  bn: { title: string; summary: string; steps: string[] };
}

const GUIDE_ITEMS: FeatureGuideItem[] = [
  {
    id: "login",
    screenshot: "/manual/01-login.png",
    en: {
      title: "1. Signing In",
      summary: "Secure role-based authentication powered by Supabase Auth.",
      steps: [
        "Enter your Work Email and Password.",
        "Use the Show/Hide toggle inside the password field to verify your input.",
        "Click Sign in to StaffTrack to open your workspace.",
      ],
    },
    bn: {
      title: "১. লগইন (Signing In)",
      summary: "Supabase Auth-এর মাধ্যমে নিরাপদ রোল-ভিত্তিক লগইন ব্যবস্থা।",
      steps: [
        "আপনার Work Email এবং Password লিখুন।",
        "পাসওয়ার্ড ঠিক আছে কিনা দেখতে Show বাটনে ক্লিক করে দেখে নিতে পারেন।",
        "Sign in to StaffTrack বাটনে ক্লিক করে ড্যাশবোর্ডে প্রবেশ করুন।",
      ],
    },
  },
  {
    id: "dashboard",
    screenshot: "/manual/02-dashboard.png",
    en: {
      title: "2. Dashboard",
      summary:
        "Real-time organization overview with KPI cards, department filter, charts, upcoming holidays, and recent updates.",
      steps: [
        "Filter all metrics by Department from the top-right dropdown.",
        "Monitor Active Employees, Present Today, Absent Today, CL, SL, Short Leave, and Attendance %.",
        "Review Monthly Attendance Breakdown, Leave Summary, Upcoming Holidays, and Staff-wise Overview.",
      ],
    },
    bn: {
      title: "২. ড্যাশবোর্ড (Dashboard)",
      summary:
        "আজকের উপস্থিতি, ছুটির সারসংক্ষেপ, আসন্ন ছুটি ও ডিপার্টমেন্ট অনুযায়ী পরিসংখ্যান এক নজরে দেখুন।",
      steps: [
        "উপরের ডানদিকের ড্রপডাউন থেকে নির্দিষ্ট Department ফিল্টার করুন।",
        "Active Employees, Present Today, Absent Today, CL, SL, Short Leave এবং Attendance % দেখুন।",
        "মাসিক চার্ট, Leave Summary, Upcoming Holidays এবং Staff-wise Overview পর্যালোচনা করুন।",
      ],
    },
  },
  {
    id: "staff",
    screenshot: "/manual/03-staff.png",
    en: {
      title: "3. Staff Management",
      summary:
        "Manage employee records, control numbers, departments, circular 200x200 WebP profile pictures, and soft deactivation.",
      steps: [
        "Search by Name or Control Number, or filter by Department and Active/Inactive status.",
        "Click + Add Employee to register new staff, or Edit to update details and upload a profile photo.",
        "Use Deactivate instead of deleting so historical attendance and report records remain intact.",
      ],
    },
    bn: {
      title: "৩. স্টাফ ম্যানেজমেন্ট (Staff Management)",
      summary:
        "কর্মচারীদের তথ্য, কন্ট্রোল নম্বর, ডিপার্টমেন্ট এবং ২০০×২০০ WebP প্রোফাইল ছবি সংরক্ষণ ও পরিচালনা করুন।",
      steps: [
        "নাম বা Control Number দিয়ে সার্চ করুন অথবা Department ও Status অনুযায়ী ফিল্টার করুন।",
        "নতুন কর্মী যোগ করতে + Add Employee এবং তথ্য বা ছবি পরিবর্তন করতে Edit ব্যবহার করুন।",
        "কেউ চাকরি ছাড়লে ডিলিট না করে Deactivate করুন, যাতে পুরনো হাজিরা ও রিপোর্ট সুরক্ষিত থাকে।",
      ],
    },
  },
  {
    id: "attendance",
    screenshot: "/manual/04-attendance.png",
    en: {
      title: "4. Attendance Calendar",
      summary:
        "Spreadsheet-style monthly attendance grid supporting P, A, CL, SL, SH (Short Leave with hours), HD, WO, and H.",
      steps: [
        "Click any cell to mark status. Choosing SH (Short Leave) opens a popup to enter hours (0.5–8h) and displays P alongside the hours (e.g., P 2h), counting the day as Present.",
        "Use checkboxes and the Bulk Update bar to mark multiple employees at once.",
        "Months auto-lock 1 day after month-end; Admins or Super Admins can unlock/lock anytime.",
      ],
    },
    bn: {
      title: "৪. অ্যাটেনডেন্স ক্যালেন্ডার (Attendance Calendar)",
      summary:
        "স্প্রেডশিট-স্টাইল মাসিক হাজিরা শীট যেখানে P, A, CL, SL, SH (Short Leave), HD, WO এবং H মার্ক করা যায়।",
      steps: [
        "যেকোনো সেলে ক্লিক করে স্ট্যাটাস দিন। SH সিলেক্ট করলে ঘন্টা (০.৫–৮) লেখার পপআপ আসবে এবং সেলে P-এর পাশে ঘন্টা দেখাবে (যেমন: P 2h), যা Present হিসেবে গণনা হবে।",
        "একাধিক কর্মীর হাজিরা একসাথে দিতে চেকবক্স ও Bulk Update ব্যবহার করুন।",
        "মাস শেষ হওয়ার ১ দিন পর মাসটি অটো-লক হয়ে যায়; Admin বা Super Admin প্রয়োজনে Unlock করতে পারবেন।",
      ],
    },
  },
  {
    id: "leave",
    screenshot: "/manual/05-leave.png",
    en: {
      title: "5. Leave Management",
      summary:
        "Independent annual accounting for Casual Leave (10 days), Sick Leave (14 days), and Short Leave (8 hours = 1 CL).",
      steps: [
        "Every completed 8 hours of Short Leave within a year automatically deducts 1 CL day; remaining hours carry forward within the same year.",
        "If CL balance reaches 0, Short Leave is still recorded and flagged with a negative balance / pending deduction warning.",
        "Use + Record CL / SL or + Record Short Leave, and switch years to view historical balances.",
      ],
    },
    bn: {
      title: "৫. লিভ ম্যানেজমেন্ট (Leave Management)",
      summary:
        "প্রতি বছর ১০ দিন CL, ১৪ দিন SL এবং প্রতি ৮ ঘন্টা Short Leave-এ ১ দিন CL কর্তনের স্বয়ংক্রিয় হিসাব।",
      steps: [
        "বছরে প্রতি ৮ ঘন্টা Short Leave পূর্ণ হলে স্বয়ংক্রিয়ভাবে ১ দিন CL কাটা হয় এবং অবশিষ্ট ঘন্টা ওই বছরের মধ্যেই জমা থাকে।",
        "CL ব্যালেন্স শূন্য হলেও Short Leave এন্ট্রি করা যায় এবং পেন্ডিং/নেগেটিভ CL সতর্কতা দেখানো হয়।",
        "+ Record CL / SL বা + Record Short Leave ব্যবহার করে ছুটি যোগ করুন এবং বছর পরিবর্তন করে পুরনো হিসাব দেখুন।",
      ],
    },
  },
  {
    id: "holidays",
    screenshot: "/manual/06-holidays.png",
    en: {
      title: "6. Holiday & Weekly Off Management",
      summary:
        "Manage government/organizational holidays, bulk CSV/JSON imports, and configurable weekly off days.",
      steps: [
        "Super Admins can toggle any day (Sunday–Saturday) as a Weekly Off day.",
        "Add single holidays with + Add Holiday or import an entire year's list via Import List (CSV/JSON).",
        "Employees working on holidays can still be marked Present on the Attendance Calendar.",
      ],
    },
    bn: {
      title: "৬. হলিডে ও সাপ্তাহিক ছুটি (Holiday & Weekly Off)",
      summary:
        "সরকারি ও প্রাতিষ্ঠানিক ছুটি যোগ/ইমপোর্ট এবং সাপ্তাহিক ছুটির দিন নির্ধারণ করুন।",
      steps: [
        "Super Admin রবিবার থেকে শনিবারের যেকোনো দিনকে Weekly Off হিসেবে সেট করতে পারেন।",
        "+ Add Holiday দিয়ে একটি ছুটি অথবা Import List দিয়ে CSV/JSON ফরম্যাটে পুরো বছরের ছুটি ইমপোর্ট করুন।",
        "ছুটির দিনেও কোনো কর্মী কাজ করলে Attendance Calendar-এ Present মার্ক করা যাবে।",
      ],
    },
  },
  {
    id: "reports",
    screenshot: "/manual/07-monthly-report.png",
    en: {
      title: "7. Attendance Reports & Export",
      summary:
        "Date-wise Monthly Reports and 12-month Yearly Reports with flexible PDF and Excel exports.",
      steps: [
        "Switch between Monthly Report (showing every date 01–31 + totals) and Yearly Report (12-month breakdown).",
        "Filter by Month, Year, Department, or Employee Name/Control No.",
        "Choose Export: Date-Wise + Summary, Date-Wise Only, or Summary Only, then click Export PDF or Export Excel.",
      ],
    },
    bn: {
      title: "৭. অ্যাটেনডেন্স রিপোর্ট ও এক্সপোর্ট (Reports & Export)",
      summary:
        "তারিখ-ভিত্তিক মাসিক রিপোর্ট এবং ১২ মাসের বাৎসরিক রিপোর্ট PDF ও Excel ফরম্যাটে ডাউনলোড করুন।",
      steps: [
        "Monthly Report (০১–৩১ তারিখসহ বিস্তারিত ও মোট হিসাব) এবং Yearly Report (১২ মাসের তুলনা) ট্যাব ব্যবহার করুন।",
        "মাস, বছর, ডিপার্টমেন্ট বা কর্মচারীর নাম/কন্ট্রোল নম্বর দিয়ে ফিল্টার করুন।",
        "Date-Wise + Summary, Date-Wise Only অথবা Summary Only সিলেক্ট করে Export PDF বা Export Excel-এ ক্লিক করুন।",
      ],
    },
  },
];

export function AboutGuideClient({
  developerAvatarUrl,
}: {
  developerAvatarUrl: string | null;
}) {
  const [lang, setLang] = useState<Language>("en");
  const isBn = lang === "bn";

  return (
    <div className="space-y-6">
      {/* Header + Language Toggle */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0f2942]">
            {isBn
              ? "সফটওয়্যার পরিচিতি ও ব্যবহার নির্দেশিকা"
              : "About StaffTrack & User Guide"}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {isBn
              ? "স্টাফট্র্যাকের প্রতিটি ফিচারের কাজ ও ব্যবহারের বিস্তারিত বিবরণ।"
              : "Software overview, developer profile, and step-by-step illustrated guide."}
          </p>
        </div>

        <div
          role="group"
          aria-label="Language selection"
          className="inline-flex rounded-lg border border-slate-200 bg-white p-1 shadow-sm"
        >
          <button
            type="button"
            onClick={() => setLang("en")}
            className={`rounded-md px-4 py-1.5 text-sm font-medium transition-colors ${
              lang === "en"
                ? "bg-[#0f2942] text-white"
                : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            English
          </button>
          <button
            type="button"
            onClick={() => setLang("bn")}
            className={`rounded-md px-4 py-1.5 text-sm font-medium transition-colors ${
              lang === "bn"
                ? "bg-[#0d9488] text-white"
                : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            বাংলা
          </button>
        </div>
      </div>

      {/* Software Summary + Developer Card */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
          <h2 className="text-base font-semibold text-[#0f2942]">
            {isBn ? "সফটওয়্যার সারসংক্ষেপ" : "Software Summary"}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            {isBn
              ? "StaffTrack একটি আধুনিক ও হালকা ওয়েব-ভিত্তিক Employee Attendance & Leave Management System। এর মাধ্যমে প্রতিষ্ঠানগুলো সহজেই কর্মীদের প্রোফাইল, দৈনিক হাজিরা, Casual Leave (১০ দিন), Sick Leave (১৪ দিন), Short Leave (৮ ঘন্টায় ১ CL), সরকারি ও সাপ্তাহিক ছুটি, অটো-লকিং, তারিখ-ভিত্তিক মাসিক ও বাৎসরিক রিপোর্ট (PDF/Excel) এবং রোল-ভিত্তিক নিরাপত্তা (Super Admin, Admin, Viewer) পরিচালনা করতে পারে।"
              : "StaffTrack is a lightweight, enterprise-ready Employee Attendance & Leave Management System. It streamlines staff directories, spreadsheet-style daily attendance tracking, independent annual Casual Leave (10 days) and Sick Leave (14 days) accounting, 8-hour Short Leave conversion, government & weekly holiday calendars, automatic month locking, date-wise PDF/Excel reporting, and strict role-based security (Super Admin, Admin, Viewer)."}
          </p>
        </div>

        <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white p-6 text-center shadow-sm">
          {developerAvatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={developerAvatarUrl}
              alt="Shakhawat Hossain"
              className="h-20 w-20 rounded-full border-2 border-[#0d9488] object-cover shadow-sm"
            />
          ) : (
            <div className="flex h-20 w-20 items-center justify-center rounded-full border-2 border-[#0d9488] bg-[#0f2942] text-2xl font-bold text-white shadow-sm">
              S
            </div>
          )}
          <p className="mt-3 text-xs font-semibold uppercase tracking-wider text-[#0d9488]">
            {isBn ? "ডেভেলপার" : "Developer"}
          </p>
          <h3 className="mt-0.5 text-lg font-bold text-[#0f2942]">
            Shakhawat Hossain
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            {isBn
              ? "সফটওয়্যার আর্কিটেক্ট ও ফুল-স্ট্যাক ডেভেলপার"
              : "Software Architect & Full-Stack Developer"}
          </p>
        </div>
      </div>

      {/* Feature-by-Feature Guide with Screenshots */}
      <div className="space-y-5">
        {GUIDE_ITEMS.map((item) => {
          const content = isBn ? item.bn : item.en;
          return (
            <section
              key={item.id}
              className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
            >
              <div className="grid grid-cols-1 gap-5 p-5 lg:grid-cols-12 lg:items-center">
                <div className="space-y-3 lg:col-span-6">
                  <h2 className="text-lg font-semibold text-[#0f2942]">
                    {content.title}
                  </h2>
                  <p className="text-sm text-slate-600">{content.summary}</p>
                  <ul className="list-disc space-y-1.5 pl-5 text-xs sm:text-sm text-slate-700">
                    {content.steps.map((step, idx) => (
                      <li key={idx}>{step}</li>
                    ))}
                  </ul>
                </div>

                <div className="lg:col-span-6">
                  <div className="overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.screenshot}
                      alt={content.title}
                      className="h-auto w-full object-contain"
                    />
                  </div>
                </div>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
