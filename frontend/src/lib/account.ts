/** Whether a page shows the business tabs: business pages, or an account that is only a business. */
export const isBusinessView = (account: { is_pet_parent: boolean; is_provider: boolean }, pathname: string) =>
  (account.is_provider && pathname.startsWith("/business")) || !account.is_pet_parent;
