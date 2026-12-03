// Help & support API (pyaarepets.api.support): cases are ERPNext Issues.
import { useGetMethod, usePostMethod } from "@/lib/frappe";

export const SUPPORT_TOPICS = ["Enquiries", "Pet Records", "Account & Privacy", "Something Else"];

export type SupportCase = { name: string; subject: string; status: string; issue_type: string; opening_date: string };

const M = "pyaarepets.api.support.";
export const SUPPORT_METHODS = { create: `${M}create_case`, mine: `${M}list_my_cases` } as const;

export const useMyCases = () => useGetMethod<SupportCase[]>(SUPPORT_METHODS.mine);
export const useCreateCase = () => usePostMethod<SupportCase>(SUPPORT_METHODS.create);
