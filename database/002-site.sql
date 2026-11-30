-- Public bootstrap settings only. No accounts, payment credentials or business data.
INSERT INTO li_setting (id, create_by, create_time, delete_flag, setting_value)
VALUES ('BASE_SETTING', 'bootstrap', CURRENT_TIMESTAMP, b'0',
  '{"siteName":"fanfei","website":"http://127.0.0.1:8086","staticPageAddress":"http://127.0.0.1:8086","copyrightOwner":"","companyName":"","icp":""}')
ON DUPLICATE KEY UPDATE id = VALUES(id);
