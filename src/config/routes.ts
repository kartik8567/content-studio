// Minimal route builder — same call shapes as the production
// "@/config/routes" barrel, mapped onto this sandbox's flat routes.
// Production paths live under /crm/... — see MERGE_GUIDE.md for the mapping.
export const routes = {
  crm: {
    // Production: /crm — the sandbox has no CRM home, so land on the module.
    home: () => "/content-studio",
    contentStudio: Object.assign(() => "/content-studio", {
      carousel: (carouselId: string) => `/content-studio/${carouselId}`,
      schedule: () => "/content-studio/schedule",
    }),
    campaigns: () => "/campaigns",
    campaign: (campaignId: string) => `/campaigns/${campaignId}`,
    // Production: /crm/contacts/[contactId] — stubbed in the sandbox.
    contact: (contactId: string) => `/contacts/${contactId}`,
  },
};
