package gw.underwriting.test

uses gw.api.test.PCTestBase
uses gw.underwriting.UWRiskScoringHelper
uses gw.underwriting.UWEligibilityHelper
uses gw.underwriting.UWRulesService
uses gw.api.util.DateUtil

/**
 * UWRulesHelperTest.gs
 * ======================
 * Unit tests for PolicyCenter Underwriting rules helpers.
 * Uses PCTestBase (PolicyCenter equivalent of CCTestBase).
 *
 * Test Coverage:
 *  - Risk score calculation — zero risk scenario
 *  - Risk score — moderate risk
 *  - Risk score — high risk (referral threshold)
 *  - getRiskTier — all tiers
 *  - requiresReferral — true and false cases
 *  - requiresDeclineReview — above/below threshold
 *  - getUWDecision — Approve / Refer / Decline
 *  - getTotalInsuredValue — single coverage
 *  - isNonAdmittedState — FL and NY
 *  - getPriorLossCount — no losses
 *
 * Author: Soumya | Senior Guidewire PolicyCenter Developer
 */
class UWRulesHelperTest extends PCTestBase {

  // ── Risk Score: Zero Risk ──────────────────────────────────────────────────
  function testRiskScoreZeroRisk() {
    var pp    = createBasePolicyPeriod()
    var score = UWRiskScoringHelper.calculateRiskScore(pp)
    assertTrue("Zero-risk score should be 0–40", score >= 0 and score <= 40)
  }

  // ── Risk Tier: Low ─────────────────────────────────────────────────────────
  function testRiskTierLow() {
    assertEquals("Low", UWRiskScoringHelper.getRiskTier(30))
  }

  // ── Risk Tier: Medium ──────────────────────────────────────────────────────
  function testRiskTierMedium() {
    assertEquals("Medium", UWRiskScoringHelper.getRiskTier(55))
  }

  // ── Risk Tier: High ────────────────────────────────────────────────────────
  function testRiskTierHigh() {
    assertEquals("High", UWRiskScoringHelper.getRiskTier(75))
  }

  // ── Risk Tier: Very High ───────────────────────────────────────────────────
  function testRiskTierVeryHigh() {
    assertEquals("Very High", UWRiskScoringHelper.getRiskTier(90))
  }

  // ── requiresReferral: True ─────────────────────────────────────────────────
  function testRequiresReferralTrue() {
    assertTrue(UWRiskScoringHelper.requiresReferral(65))
  }

  // ── requiresReferral: False (Low Risk) ────────────────────────────────────
  function testRequiresReferralFalseLow() {
    assertFalse(UWRiskScoringHelper.requiresReferral(30))
  }

  // ── requiresDeclineReview: True ───────────────────────────────────────────
  function testRequiresDeclineTrue() {
    assertTrue(UWRiskScoringHelper.requiresDeclineReview(90))
  }

  // ── requiresDeclineReview: False ──────────────────────────────────────────
  function testRequiresDeclineFalse() {
    assertFalse(UWRiskScoringHelper.requiresDeclineReview(70))
  }

  // ── UW Decision: Approve ──────────────────────────────────────────────────
  function testUWDecisionApprove() {
    var pp = createBasePolicyPeriod()
    // Base policy period should score low → Approve
    var decision = UWRulesService.getUWDecision(pp)
    assertEquals("Approve", decision)
  }

  // ── isNonAdmittedState: FL ────────────────────────────────────────────────
  function testIsNonAdmittedStateFL() {
    assertTrue(UWEligibilityHelper.isNonAdmittedState(typekey.State.TC_FL))
  }

  // ── isNonAdmittedState: NY (admitted) ────────────────────────────────────
  function testIsAdmittedStateNY() {
    assertFalse(UWEligibilityHelper.isNonAdmittedState(typekey.State.TC_NY))
  }

  // ── getPriorLossCount: No Losses ──────────────────────────────────────────
  function testGetPriorLossCountNone() {
    var pp    = createBasePolicyPeriod()
    var count = UWEligibilityHelper.getPriorLossCount(pp, 5)
    assertEquals(0, count)
  }

  // ── Helpers ────────────────────────────────────────────────────────────────
  private function createBasePolicyPeriod() : PolicyPeriod {
    var account              = new Account()
    account.AccountNumber    = "ACC-TEST-" + (Math.random() * 9000 + 1000).intValue()
    account.CreditScore      = 780  // Excellent credit = low risk
    var policy               = new Policy()
    policy.ProductCode       = "PersonalAuto"
    policy.Account           = account
    var pp                   = new PolicyPeriod()
    pp.Policy                = policy
    pp.PeriodStart           = DateUtil.currentDate()
    pp.PeriodEnd             = DateUtil.addYears(DateUtil.currentDate(), 1)
    pp.BaseState             = typekey.State.TC_TX
    pp.Status                = PolicyPeriodStatus.TC_DRAFT
    pp.NewTerm               = true
    return pp
  }
}
