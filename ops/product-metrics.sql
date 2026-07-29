SELECT
  COUNT(DISTINCT CASE WHEN name = 'visited' THEN session_id END) AS users,
  COUNT(DISTINCT CASE WHEN name = 'card_created' THEN session_id END) AS creators,
  COUNT(DISTINCT CASE WHEN name = 'card_created' THEN card_id END) AS cards_created,
  COUNT(DISTINCT CASE WHEN name = 'card_viewed' THEN session_id END) AS viewers,
  COUNT(DISTINCT CASE WHEN name = 'compare_completed' THEN session_id END) AS comparers,
  COUNT(DISTINCT CASE WHEN name = 'mutual_match_found' THEN session_id END) AS matched_users,
  COUNT(DISTINCT CASE WHEN name = 'proposal_copied' THEN session_id END) AS proposal_users,
  COUNT(DISTINCT CASE WHEN name = 'card_shared' THEN session_id END) AS sharing_users,
  COUNT(DISTINCT CASE WHEN name = 'returned' THEN session_id END) AS returned_users,
  COUNT(DISTINCT CASE WHEN name = 'visited' AND occurred_on >= date('now', '-6 days') THEN session_id END) AS users_7d,
  COUNT(DISTINCT CASE WHEN name = 'card_created' AND occurred_on >= date('now', '-6 days') THEN session_id END) AS creators_7d,
  COUNT(DISTINCT CASE WHEN name = 'compare_completed' AND occurred_on >= date('now', '-6 days') THEN session_id END) AS comparers_7d,
  (SELECT COUNT(*) FROM trade_cards WHERE status = 'active' AND expires_at > unixepoch()) AS active_cards,
  (SELECT COUNT(*) FROM reports) AS reports,
  (SELECT COUNT(*) FROM trade_cards WHERE status = 'hidden') AS hidden_cards
FROM product_events;
