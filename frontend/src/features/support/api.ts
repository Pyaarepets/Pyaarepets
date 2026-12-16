// Help & support API (pyaarepets.api.support): cases are ERPNext Issues.
import { useDoc, useGetMethod, usePostMethod } from "@/lib/frappe";

export const SUPPORT_TOPICS = ["Enquiries", "Pet Records", "Account & Privacy", "Something Else"];

export type SupportCase = { name: string; subject: string; status: string; issue_type: string; opening_date: string };
/** One case as Frappe REST returns it; `description` is the user's message, stored HTML-escaped. */
export type SupportCaseDetail = Omit<SupportCase, "opening_date"> & { description: string; creation: string };

/** Cases a user can no longer add to; anything else is still with the team. */
export const CLOSED_STATUSES = ["Resolved", "Closed"];

const M = "pyaarepets.api.support.";
export const SUPPORT_METHODS = { create: `${M}create_case`, mine: `${M}list_my_cases` } as const;

export const useMyCases = () => useGetMethod<SupportCase[]>(SUPPORT_METHODS.mine);
export const useCreateCase = () => usePostMethod<SupportCase>(SUPPORT_METHODS.create);
/** The user's own case over REST (the permission hook allows only the person who raised it). */
export const useCase = (name?: string) => useDoc<SupportCaseDetail>("Issue", name);

/** Turn the stored, HTML-escaped message back into the text the user typed. */
export const messageText = (html: string) => new DOMParser().parseFromString(html, "text/html").body.textContent ?? "";
