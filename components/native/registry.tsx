import type { ComponentType } from "react";

import type { Route, SiteConfig } from "../../lib/site-config";

import type { PageContent } from "../../lib/content";

import HomePage from "./HomePage";
import ContactPage from "./ContactPage";
import CookiesPage from "./CookiesPage";
import CoupleNicknameGeneratorPage from "./CoupleNicknameGeneratorPage";
import GroupNameCombinerPage from "./GroupNameCombinerPage";
import NameCombinerPage from "./NameCombinerPage";
import ShipNameGeneratorPage from "./ShipNameGeneratorPage";
import PrivacyPage from "./PrivacyPage";
import RefundsPage from "./RefundsPage";
import TermsPage from "./TermsPage";
import PricingPage from "./PricingPage";
import ReadAloudTestPage from "./ReadAloudTestPage";
import WeddingHashtagGeneratorPage from "./WeddingHashtagGeneratorPage";

// AUTO-COMPOSED by the per-route native authoring pass — entries are
// merged per route from each accepted patch; hand edits are overwritten.
// An unregistered route renders the deterministic composition.

export type NativeRouteProps = {
  route: Route;
  content: PageContent;
  config: SiteConfig;
};

export const nativeRoutes: Record<string, ComponentType<NativeRouteProps>> = {
  "/": HomePage,
  "/contact/": ContactPage,
  "/cookies/": CookiesPage,
  "/couple-nickname-generator/": CoupleNicknameGeneratorPage,
  "/group-name-combiner/": GroupNameCombinerPage,
  "/name-combiner/": NameCombinerPage,
  "/ship-name-generator/": ShipNameGeneratorPage,
  "/privacy/": PrivacyPage,
  "/terms/": TermsPage,
  "/refunds/": RefundsPage,
  "/pricing/": PricingPage,
  "/read-aloud-test/": ReadAloudTestPage,
  "/wedding-hashtag-generator/": WeddingHashtagGeneratorPage,
};

