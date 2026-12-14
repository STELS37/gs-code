fn can_post(confirmed:bool, bid:int, offer:int) -> bool
  requires bid >= 0 && offer > 0
  ensures !confirmed || result
  ensures !result || confirmed || (bid > 0 && bid < offer)
  = confirmed || bid > 0 && bid < offer;
