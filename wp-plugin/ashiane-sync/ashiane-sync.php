<?php
/**
 * Plugin Name: Ashiane Sync
 * Description: REST API for the Ashiane app: auth + shared lists + installments, incomes, assets, expenses, methods, prices.
 * Version: 1.2.0
 * Requires at least: 6.0
 */

defined('ABSPATH') || exit;

define('ASH_SYNC_VERSION', '1.2.0');
define('ASH_APP_NAME', 'ashiane-app');

function ash_sync_tables() {
    global $wpdb;
    return array(
        'cat'  => $wpdb->prefix . 'ash_categories',
        'sub'  => $wpdb->prefix . 'ash_subs',
        'item' => $wpdb->prefix . 'ash_items',
        'installment' => $wpdb->prefix . 'ash_installments',
        'method' => $wpdb->prefix . 'ash_methods',
        'income' => $wpdb->prefix . 'ash_incomes',
        'asset'  => $wpdb->prefix . 'ash_assets',
        'expense' => $wpdb->prefix . 'ash_expenses',
        'price'  => $wpdb->prefix . 'ash_prices',
    );
}

function ash_sync_activate() {
    global $wpdb;
    require_once ABSPATH . 'wp-admin/includes/upgrade.php';
    $t = ash_sync_tables();
    $charset = $wpdb->get_charset_collate();
    dbDelta("CREATE TABLE {$t['cat']} (
        id varchar(32) NOT NULL, name varchar(200) NOT NULL, created_at bigint(20) NOT NULL DEFAULT 0,
        PRIMARY KEY (id)) $charset;");
    dbDelta("CREATE TABLE {$t['sub']} (
        id varchar(32) NOT NULL, category_id varchar(32) NOT NULL, name varchar(200) NOT NULL,
        PRIMARY KEY (id), KEY category_id (category_id)) $charset;");
    dbDelta("CREATE TABLE {$t['item']} (
        id varchar(32) NOT NULL, sub_id varchar(32) NOT NULL, name varchar(300) NOT NULL,
        photo_url text NULL, priority varchar(20) NOT NULL DEFAULT 'normal',
        status varchar(20) NOT NULL DEFAULT 'not_bought', store varchar(200) NULL,
        price bigint(20) NOT NULL DEFAULT 0, paid_amount bigint(20) NOT NULL DEFAULT 0,
        pay_method varchar(20) NOT NULL DEFAULT 'cash', receipt_url text NULL,
        note text NULL, updated_at bigint(20) NOT NULL DEFAULT 0,
        PRIMARY KEY (id), KEY sub_id (sub_id)) $charset;");
}
register_activation_hook(__FILE__, 'ash_sync_activate');

function ash_sync_can_read()  { return is_user_logged_in(); }
function ash_sync_can_write() { return current_user_can('edit_posts'); }

function ash_sync_sanitize_id($v) {
    $v = substr(preg_replace('/[^a-zA-Z0-9]/', '', (string) $v), 0, 32);
    return $v !== '' ? $v : wp_generate_password(12, false);
}

function ash_sync_issue_token($user_id) {
    if (!class_exists('WP_Application_Passwords')) {
        require_once ABSPATH . 'wp-admin/includes/class-wp-application-passwords.php';
    }
    foreach ((array) WP_Application_Passwords::get_user_application_passwords($user_id) as $item) {
        if (isset($item['name']) && $item['name'] === ASH_APP_NAME) {
            WP_Application_Passwords::delete_application_password($user_id, $item['UUID']);
        }
    }
    $res = WP_Application_Passwords::create_new_application_password($user_id, array('name' => ASH_APP_NAME));
    if (is_wp_error($res)) return $res;
    return $res[0];
}

function ash_sync_user_json($user) {
    return array('id' => $user->ID, 'username' => $user->user_login, 'display' => $user->display_name);
}

add_action('rest_api_init', function () {
    $ns = 'ashiane/v1';

    // ---- auth (public) ----
    register_rest_route($ns, '/auth/register', array(
        'methods' => 'POST', 'callback' => 'ash_auth_register', 'permission_callback' => '__return_true',
    ));
    register_rest_route($ns, '/auth/login', array(
        'methods' => 'POST', 'callback' => 'ash_auth_login', 'permission_callback' => '__return_true',
    ));
    register_rest_route($ns, '/auth/forgot', array(
        'methods' => 'POST', 'callback' => 'ash_auth_forgot', 'permission_callback' => '__return_true',
    ));
    register_rest_route($ns, '/auth/password', array(
        'methods' => 'PUT', 'callback' => 'ash_auth_password', 'permission_callback' => 'ash_sync_can_read',
    ));

    // ---- data ----
    register_rest_route($ns, '/state', array(
        'methods' => 'GET', 'callback' => 'ash_sync_state', 'permission_callback' => 'ash_sync_can_read',
    ));
    foreach (array('categories' => 'cat', 'subs' => 'sub', 'items' => 'item') as $rest => $tk) {
        register_rest_route($ns, '/' . $rest, array(
            'methods' => 'POST',
            'callback' => function ($r) use ($tk) { return ash_sync_create($tk, $r); },
            'permission_callback' => 'ash_sync_can_write',
        ));
        register_rest_route($ns, '/' . $rest . '(?P<id>[a-zA-Z0-9]+)', array(
            array(
                'methods' => 'PUT',
                'callback' => function ($r) use ($tk) { return ash_sync_update($tk, $r); },
                'permission_callback' => 'ash_sync_can_write',
            ),
            array(
                'methods' => 'DELETE',
                'callback' => function ($r) use ($tk) { return ash_sync_delete($tk, $r); },
                'permission_callback' => 'ash_sync_can_write',
            ),
        ));
    }
});

function ash_valid_phone($u) { return is_string($u) && preg_match('/^09\d{9}$/', $u); }

function ash_auth_register($r) {
    $username = trim((string) $r->get_param('username'));
    $password = (string) $r->get_param('password');
    $email = sanitize_email((string) $r->get_param('email'));
    if (!ash_valid_phone($username)) return new WP_Error('bad_user', 'شماره موبایل معتبر نیست (مثل 09123456789)', array('status' => 400));
    if (strlen($password) < 4) return new WP_Error('bad_pass', 'رمز حداقل ۴ کاراکتر باشد', array('status' => 400));
    if ($email !== '' && !is_email($email)) return new WP_Error('bad_email', 'ایمیل معتبر نیست', array('status' => 400));
    if (username_exists($username)) return new WP_Error('exists', 'این شماره قبلا ثبت شده است', array('status' => 409));
    if ($email !== '' && email_exists($email)) return new WP_Error('exists', 'این ایمیل قبلا ثبت شده است', array('status' => 409));
    $uid = wp_create_user($username, $password, $email);
    if (is_wp_error($uid)) return new WP_Error('create', 'ساخت کاربر ناموفق بود', array('status' => 500));
    $u = get_user_by('id', $uid);
    $u->set_role('author');
    wp_update_user(array('ID' => $uid, 'display_name' => $username));
    $token = ash_sync_issue_token($uid);
    if (is_wp_error($token)) return new WP_Error('token', 'ساخت توکن ناموفق بود', array('status' => 500));
    return rest_ensure_response(array('token' => $token, 'user' => ash_sync_user_json($u)));
}

function ash_auth_login($r) {
    $username = trim((string) $r->get_param('username'));
    $password = (string) $r->get_param('password');
    if ($username === '' || $password === '') return new WP_Error('bad', 'نام کاربری و رمز لازم است', array('status' => 400));
    $u = wp_authenticate($username, $password);
    if (is_wp_error($u)) return new WP_Error('auth', 'نام کاربری یا رمز اشتباه است', array('status' => 401));
    $token = ash_sync_issue_token($u->ID);
    if (is_wp_error($token)) return new WP_Error('token', 'ساخت توکن ناموفق بود', array('status' => 500));
    return rest_ensure_response(array('token' => $token, 'user' => ash_sync_user_json($u)));
}

function ash_auth_forgot($r) {
    $username = trim((string) $r->get_param('username'));
    if ($username === '') return new WP_Error('bad', 'شماره موبایل لازم است', array('status' => 400));
    $u = get_user_by('login', $username);
    if (!$u) $u = get_user_by('email', $username);
    if (!$u) return new WP_Error('no_user', 'کاربری با این مشخصات نیست', array('status' => 404));
    if (empty($u->user_email)) return new WP_Error('no_email', 'برای این حساب ایمیل ثبت نشده است', array('status' => 400));
    $ok = retrieve_password($u->user_login);
    if (is_wp_error($ok)) return new WP_Error('mail', 'ارسال ایمیل ناموفق بود', array('status' => 500));
    return rest_ensure_response(array('ok' => true));
}

function ash_auth_password($r) {
    $new = (string) $r->get_param('new_password');
    if (strlen($new) < 4) return new WP_Error('bad_pass', 'رمز حداقل ۴ کاراکتر باشد', array('status' => 400));
    wp_set_password($new, get_current_user_id());
    return rest_ensure_response(array('ok' => true));
}

// ---- SMTP واقعی برای تحویل ایمیل (به‌جای mail ساده هاست) ----
add_action('phpmailer_init', 'ash_smtp_config');
function ash_smtp_config($m) {
    $u = get_option('ash_smtp_user', '');
    $p = get_option('ash_smtp_pass', '');
    if ($u === '' || $p === '') return;
    $m->isSMTP();
    $m->Host = 'localhost';
    $m->Port = 25;
    $m->SMTPAuth = true;
    $m->Username = $u;
    $m->Password = $p;
    $m->SMTPAutoTLS = false;
}
add_filter('wp_mail_from', function () { return 'noreply@mrezaarmanian.ir'; });
add_filter('wp_mail_from_name', function () { return 'Ashiane'; });

// ---- shared-list CRUD (same shape as before, ash_ tables) ----
function ash_sync_state() {
    global $wpdb;
    $t = ash_sync_tables();
    return rest_ensure_response(array(
        'categories' => $wpdb->get_results("SELECT id, name FROM {$t['cat']} ORDER BY created_at ASC", ARRAY_A),
        'subs'       => $wpdb->get_results("SELECT id, category_id AS categoryId, name FROM {$t['sub']}", ARRAY_A),
        'items'      => $wpdb->get_results("SELECT id, sub_id AS subId, name, photo_url AS photo, priority, status, store, price, paid_amount AS paidAmount, pay_method AS payMethod, receipt_url AS receipt, note FROM {$t['item']} ORDER BY updated_at DESC", ARRAY_A),
        'server_time' => time(),
    ));
}

function ash_sync_fields($tk, $r, $is_create) {
    $g = function ($k, $dflt = null) use ($r) { return $r->has_param($k) ? $r->get_param($k) : $dflt; };
    if ($tk === 'cat') {
        $f = array('name' => sanitize_text_field($g('name', '')));
        if ($is_create) { $f['id'] = ash_sync_sanitize_id($g('id', '')); $f['created_at'] = time(); }
        if ($f['name'] === '') return new WP_Error('bad_name', 'name required', array('status' => 400));
        return $f;
    }
    if ($tk === 'sub') {
        $f = array();
        if ($is_create || $r->has_param('categoryId')) $f['category_id'] = ash_sync_sanitize_id($g('categoryId', ''));
        if ($r->has_param('name')) $f['name'] = sanitize_text_field($g('name'));
        if ($is_create) {
            $f['id'] = ash_sync_sanitize_id($g('id', ''));
            if (empty($f['category_id']) || !isset($f['name']) || $f['name'] === '') return new WP_Error('bad_params', 'categoryId+name required', array('status' => 400));
        }
        return $f;
    }
    $f = array();
    $map = array('name' => 'name', 'subId' => 'sub_id', 'photo' => 'photo_url', 'priority' => 'priority', 'status' => 'status', 'store' => 'store', 'price' => 'price', 'paidAmount' => 'paid_amount', 'payMethod' => 'pay_method', 'receipt' => 'receipt_url', 'note' => 'note');
    $allowed = array('priority' => array('essential', 'normal', 'unimportant'), 'status' => array('not_bought', 'buying', 'bought'), 'payMethod' => array('cash', 'check', 'snapppay', 'digipay'));
    foreach ($map as $api => $col) {
        if (!$r->has_param($api)) continue;
        $v = $g($api);
        if (in_array($col, array('price', 'paid_amount'), true)) { $f[$col] = max(0, intval($v)); continue; }
        if (in_array($col, array('photo_url', 'receipt_url'), true)) { $f[$col] = esc_url_raw($v); continue; }
        if ($col === 'sub_id') { $f[$col] = ash_sync_sanitize_id($v); continue; }
        $f[$col] = sanitize_text_field($v);
    }
    foreach ($allowed as $api => $vals) {
        $col = $map[$api];
        if (isset($f[$col]) && !in_array($f[$col], $vals, true)) return new WP_Error('bad_value', "$api invalid", array('status' => 400));
    }
    if ($is_create) {
        $f['id'] = ash_sync_sanitize_id($g('id', ''));
        if (empty($f['sub_id']) || empty($f['name'])) return new WP_Error('bad_params', 'subId+name required', array('status' => 400));
        $f['updated_at'] = time();
    } elseif (count($f)) {
        $f['updated_at'] = time();
    }
    return $f;
}

function ash_sync_create($tk, $r) {
    global $wpdb;
    $t = ash_sync_tables();
    $f = ash_sync_fields($tk, $r, true);
    if (is_wp_error($f)) return $f;
    $ok = $wpdb->insert($t[$tk], $f);
    if (!$ok) return new WP_Error('db', 'insert failed', array('status' => 500));
    return rest_ensure_response(array('id' => $f['id']));
}

function ash_sync_update($tk, $r) {
    global $wpdb;
    $t = ash_sync_tables();
    $id = ash_sync_sanitize_id($r['id']);
    $f = ash_sync_fields($tk, $r, false);
    if (is_wp_error($f)) return $f;
    if (empty($f)) return new WP_Error('empty', 'nothing to update', array('status' => 400));
    $ok = $wpdb->update($t[$tk], $f, array('id' => $id));
    if ($ok === false) return new WP_Error('db', 'update failed', array('status' => 500));
    return rest_ensure_response(array('id' => $id, 'updated' => intval($ok)));
}

function ash_sync_delete($tk, $r) {
    global $wpdb;
    $t = ash_sync_tables();
    $id = ash_sync_sanitize_id($r['id']);
    if ($tk === 'cat') {
        $subs = $wpdb->get_col($wpdb->prepare("SELECT id FROM {$t['sub']} WHERE category_id = %s", $id));
        foreach ($subs as $sid) {
            $wpdb->delete($t['item'], array('sub_id' => $sid));
            $wpdb->delete($t['sub'], array('id' => $sid));
        }
    } elseif ($tk === 'sub') {
        $wpdb->delete($t['item'], array('sub_id' => $id));
    }
    $ok = $wpdb->delete($t[$tk], array('id' => $id));
    if ($ok === false) return new WP_Error('db', 'delete failed', array('status' => 500));
    return rest_ensure_response(array('id' => $id, 'deleted' => intval($ok)));
}
