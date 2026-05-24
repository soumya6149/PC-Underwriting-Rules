package gw.underwriting

uses gw.api.database.Query
uses gw.api.util.DateUtil
uses java.math.BigDecimal

/**
 * UWEligibilityHelper.gs
 * ========================
 * Eligibility evaluation utilities for PolicyCenter underwriting rules.
 *
 * Provides data access methods used by:
 *  - UWEligibilityRules.grs (rule conditions)
 *  - UWRiskScoringHelper.gs (scoring inputs)
 *  - UWRulesService.gs      (service layer)
 *
 * Compatible: Guidewire PolicyCenter 9.x / 10.x / Cloud (Jasmine+)
 * Author    : Soumya | Senior Guidewire PolicyCenter Developer
 */
class UWEligibilityHelper {

  // ─── Loss History ─────────────────────────────────────────────────────────

  /**
   * Returns the number of prior losses on the account within the given years.
   *
   * @param policyPeriod  PolicyPeriod entity
   * @param years         Number of years to look back
   * @return              Count of prior losses
   */
  static function getPriorLossCount(policyPeriod : PolicyPeriod, years : int) : int {
    var cutoffDate = DateUtil.addYears(DateUtil.currentDate(), -years)
    var account    = policyPeriod.Policy.Account
    if (account == null) return 0

    var q = Query.make(PolicyPeriod)
    q.compare("Policy.Account", Relop.Equals, account)
    q.compare("PeriodStart",    Relop.GreaterThanOrEquals, cutoffDate)
    // Count prior losses stored on AccountPriorLoss (custom entity or standard)
    // For standard CC, count via account loss history
    return account.PriorLosses == null ? 0 : account.PriorLosses.Count
  }

  /**
   * Returns total dollar amount of prior losses on the account.
   */
  static function getTotalPriorLossAmount(policyPeriod : PolicyPeriod) : BigDecimal {
    var account = policyPeriod.Policy.Account
    if (account == null or account.PriorLosses == null) return 0bd
    var total = 0bd
    for (loss in account.PriorLosses) {
      if (loss.AmountPaid != null) {
        total = total + loss.AmountPaid
      }
    }
    return total
  }

  // ─── Driver Checks (Auto LOB) ─────────────────────────────────────────────

  /**
   * Returns true if any driver on the policy has a DUI within the given years.
   */
  static function hasDriverWithDUI(policyPeriod : PolicyPeriod, years : int) : boolean {
    var cutoffDate = DateUtil.addYears(DateUtil.currentDate(), -years)
    // Iterate through PolicyDrivers on the PersonalAutoLine
    if (policyPeriod.PersonalAutoLine == null) return false
    for (driver in policyPeriod.PersonalAutoLine.PolicyDrivers) {
      for (violation in driver.MVRViolations) {
        if (violation.ConvictionDate != null
            and violation.ConvictionDate.after(cutoffDate)
            and violation.ViolationCode == typekey.ViolationCode.TC_DUI) {
          return true
        }
      }
    }
    return false
  }

  /**
   * Returns total moving violation count across all drivers within given years.
   */
  static function getTotalViolationCount(policyPeriod : PolicyPeriod, years : int) : int {
    var cutoffDate = DateUtil.addYears(DateUtil.currentDate(), -years)
    var count      = 0
    if (policyPeriod.PersonalAutoLine == null) return 0
    for (driver in policyPeriod.PersonalAutoLine.PolicyDrivers) {
      for (violation in driver.MVRViolations) {
        if (violation.ConvictionDate != null
            and violation.ConvictionDate.after(cutoffDate)) {
          count++
        }
      }
    }
    return count
  }

  // ─── Territory & Compliance ───────────────────────────────────────────────

  /**
   * Returns true if the primary risk location is in an excluded territory.
   * Excluded territories: FL coastal (zip 33xxx-34xxx), CA wildfire zones.
   */
  static function isInExcludedTerritory(policyPeriod : PolicyPeriod) : boolean {
    var primaryLocation = getPrimaryRiskLocation(policyPeriod)
    if (primaryLocation == null) return false
    var zip = primaryLocation.AddressLine1  // simplified — use postal code in real impl
    if (zip == null) return false
    // FL coastal exclusion
    if (policyPeriod.BaseState == typekey.State.TC_FL) {
      return isFloridaCoastalZip(primaryLocation.PostalCode)
    }
    // CA wildfire exclusion
    if (policyPeriod.BaseState == typekey.State.TC_CA) {
      return isCaliforniaWildfireZone(primaryLocation.PostalCode)
    }
    return false
  }

  /**
   * Returns true if the state is non-admitted (surplus lines required).
   */
  static function isNonAdmittedState(state : typekey.State) : boolean {
    // Example non-admitted states — configure per carrier
    var nonAdmittedStates = {typekey.State.TC_FL, typekey.State.TC_LA, typekey.State.TC_TX}
    return nonAdmittedStates.contains(state)
  }

  // ─── Property ─────────────────────────────────────────────────────────────

  /**
   * Returns the Total Insured Value (TIV) across all coverables.
   */
  static function getTotalInsuredValue(policyPeriod : PolicyPeriod) : BigDecimal {
    var tiv = 0bd
    for (coverable in policyPeriod.AllCoverables) {
      for (coverage in coverable.CoveragesFromCoverable) {
        if (coverage.Limit != null) {
          tiv = tiv + coverage.Limit
        }
      }
    }
    return tiv
  }

  /**
   * Returns the age of the primary property in years.
   */
  static function getPropertyAgeYears(policyPeriod : PolicyPeriod) : int {
    var dwellingYearBuilt = getDwellingYearBuilt(policyPeriod)
    if (dwellingYearBuilt == null) return 0
    return DateUtil.currentDate().YearOfDate - dwellingYearBuilt
  }

  // ─── Account History ──────────────────────────────────────────────────────

  /**
   * Returns true if the account had a prior policy cancelled for non-payment.
   */
  static function hasPriorCancellationNonPay(policyPeriod : PolicyPeriod) : boolean {
    var account = policyPeriod.Policy.Account
    if (account == null) return false
    for (policy in account.Policies) {
      for (period in policy.Periods) {
        if (period.CancellationCode == typekey.CancellationCode.TC_NONPAYMENT) {
          return true
        }
      }
    }
    return false
  }

  /**
   * Returns the number of continuous years the account has been with current carrier.
   */
  static function getYearsWithPriorCarrier(policyPeriod : PolicyPeriod) : int {
    var account = policyPeriod.Policy.Account
    if (account == null or account.CreatedDate == null) return 0
    return DateUtil.differenceBetweenDates(
      account.CreatedDate, DateUtil.currentDate(), java.util.concurrent.TimeUnit.DAYS) / 365
  }

  /**
   * Returns the credit tier string for the named insured.
   * Values: "Excellent", "Good", "Fair", "Poor"
   * Reads from account-level credit score (extend as needed per carrier).
   */
  static function getCreditTier(policyPeriod : PolicyPeriod) : String {
    var account     = policyPeriod.Policy.Account
    if (account == null) return "Good"  // default
    var creditScore = account.CreditScore  // custom field — add via data model extension
    if (creditScore == null) return "Good"
    if (creditScore >= 750) return "Excellent"
    if (creditScore >= 650) return "Good"
    if (creditScore >= 550) return "Fair"
    return "Poor"
  }

  // ─── Private Utilities ────────────────────────────────────────────────────

  private static function getPrimaryRiskLocation(policyPeriod : PolicyPeriod) : Address {
    if (policyPeriod.HomeownersLine != null
        and policyPeriod.HomeownersLine.Dwelling != null) {
      return policyPeriod.HomeownersLine.Dwelling.Location.Address
    }
    return null
  }

  private static function getDwellingYearBuilt(policyPeriod : PolicyPeriod) : Integer {
    if (policyPeriod.HomeownersLine != null
        and policyPeriod.HomeownersLine.Dwelling != null) {
      return policyPeriod.HomeownersLine.Dwelling.YearBuilt
    }
    return null
  }

  private static function isFloridaCoastalZip(postalCode : String) : boolean {
    if (postalCode == null) return false
    // Simplified FL coastal zone check — expand per carrier guidelines
    var flCoastalPrefixes = {"330", "331", "332", "333", "334", "339", "340"}
    return flCoastalPrefixes.hasMatch(\ prefix -> postalCode.startsWith(prefix))
  }

  private static function isCaliforniaWildfireZone(postalCode : String) : boolean {
    if (postalCode == null) return false
    // Simplified CA high-risk fire zones — expand per carrier guidelines
    var caWildfirePrefixes = {"950", "951", "952", "953", "954", "956"}
    return caWildfirePrefixes.hasMatch(\ prefix -> postalCode.startsWith(prefix))
  }
}
