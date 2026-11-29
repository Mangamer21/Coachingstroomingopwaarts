UPDATE site_content
SET document = json_set(document, '$.contact.phone', '+32 468 02 70 48'),
    updated_at = CURRENT_TIMESTAMP
WHERE id = 1;
