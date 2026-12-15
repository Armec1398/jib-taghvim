<?php
/**
 * Plugin Name: Boghche Sync
 * Description: REST API for the Boghche app: auth + shared lists + installments, incomes, assets, expenses, methods, prices.
 * Version: 1.3.6
 * Requires at least: 6.0
 */

defined('ABSPATH') || exit;

define('ASH_SYNC_VERSION', '1.3.6');
define('ASH_APP_NAME', 'boghche-app');

// آدرس سرویس قیمت TGJU (اختیاری؛ دقیق و غیرتخمینی).
// اول این ریپو را رایگان روی ورسل دیپلوی کن: https://github.com/sabernoori/tgju-live-prices-api
// بعد آدرسش را اینجا بگذار، مثلا: https://tgju-live-prices.vercel.app
// تا وقتی خالی است، قیمت‌ها از والکس می‌آیند (دلار=تتر و طلا/سکه تخمینی از طلای جهانی).
if (!defined('ASH_TGJU_URL')) define('ASH_TGJU_URL', '');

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
        bought_date date NULL,
        note text NULL, updated_at bigint(20) NOT NULL DEFAULT 0,
        PRIMARY KEY (id), KEY sub_id (sub_id)) $charset;");
    dbDelta("CREATE TABLE {$t['installment']} (
        id varchar(32) NOT NULL, title varchar(300) NOT NULL,
        amount bigint(20) NOT NULL DEFAULT 0, method varchar(100) NOT NULL DEFAULT '',
        due_date date NOT NULL, status varchar(20) NOT NULL DEFAULT 'pending',
        note text NULL, created_at bigint(20) NOT NULL DEFAULT 0,
        PRIMARY KEY (id), KEY due_date (due_date)) $charset;");
    dbDelta("CREATE TABLE {$t['method']} (
        id varchar(32) NOT NULL, name varchar(100) NOT NULL,
        PRIMARY KEY (id)) $charset;");
    dbDelta("CREATE TABLE {$t['income']} (
        id varchar(32) NOT NULL, title varchar(300) NOT NULL,
        amount bigint(20) NOT NULL DEFAULT 0, date date NOT NULL,
        repeat_mode varchar(20) NOT NULL DEFAULT 'none',
        repeat_until date NULL, note text NULL,
        PRIMARY KEY (id), KEY date (date)) $charset;");
    dbDelta("CREATE TABLE {$t['asset']} (
        id varchar(32) NOT NULL, kind varchar(20) NOT NULL DEFAULT 'other',
        title varchar(300) NOT NULL, qty double NOT NULL DEFAULT 0,
        note text NULL, value_toman bigint(20) NULL, unit varchar(20) NULL,
        PRIMARY KEY (id)) $charset;");
    dbDelta("CREATE TABLE {$t['expense']} (
        id varchar(32) NOT NULL, title varchar(300) NOT NULL,
        amount bigint(20) NOT NULL DEFAULT 0, paid_amount bigint(20) NOT NULL DEFAULT 0,
        group_name varchar(200) NOT NULL DEFAULT '', note text NULL, exp_date date NULL,
        PRIMARY KEY (id)) $charset;");
    dbDelta("CREATE TABLE {$t['price']} (
        pkey varchar(40) NOT NULL, pvalue double NOT NULL DEFAULT 0, updated bigint(20) NOT NULL DEFAULT 0,
        PRIMARY KEY (pkey)) $charset;");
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
    register_rest_route($ns, '/snapshot', array(
        'methods' => 'GET', 'callback' => 'ash_sync_snapshot', 'permission_callback' => 'ash_sync_can_read',
    ));
    foreach (array('categories' => 'cat', 'subs' => 'sub', 'items' => 'item') as $rest => $tk) {
        register_rest_route($ns, '/' . $rest, array(
            'methods' => 'POST',
            'callback' => function ($r) use ($tk) { return ash_sync_create($tk, $r); },
            'permission_callback' => 'ash_sync_can_write',
        ));
        register_rest_route($ns, '/' . $rest . '/(?P<id>[a-zA-Z0-9]+)', array(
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
add_filter('wp_mail_from_name', function () { return 'Boghche'; });

// ---- shared-list CRUD (same shape as before, ash_ tables) ----
function ash_sync_state() {
    global $wpdb;
    $t = ash_sync_tables();
    return rest_ensure_response(array(
        'categories' => $wpdb->get_results("SELECT id, name FROM {$t['cat']} ORDER BY created_at ASC", ARRAY_A),
        'subs'       => $wpdb->get_results("SELECT id, category_id AS categoryId, name FROM {$t['sub']}", ARRAY_A),
        'items'      => $wpdb->get_results("SELECT id, sub_id AS subId, name, photo_url AS photo, priority, status, store, price, paid_amount AS paidAmount, pay_method AS payMethod, receipt_url AS receipt, bought_date AS boughtDate, note FROM {$t['item']} ORDER BY updated_at DESC", ARRAY_A),
        'server_time' => time(),
    ));
}

// همه داده‌ها در یک درخواست؛ کلیدها همان کلیدهای کش اپ هستند (st, ins, met, inc, ass, exp, pr)
function ash_sync_snapshot() {
    return rest_ensure_response(array(
        'st'  => ash_sync_state()->get_data(),
        'ins' => ash_g_list('installments')->get_data(),
        'met' => ash_g_list('methods')->get_data(),
        'inc' => ash_g_list('incomes')->get_data(),
        'ass' => ash_g_list('assets')->get_data(),
        'exp' => ash_g_list('expenses')->get_data(),
        'pr'  => ash_prices_get()->get_data(),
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
    $map = array('name' => 'name', 'subId' => 'sub_id', 'photo' => 'photo_url', 'priority' => 'priority', 'status' => 'status', 'store' => 'store', 'price' => 'price', 'paidAmount' => 'paid_amount', 'payMethod' => 'pay_method', 'receipt' => 'receipt_url', 'boughtDate' => 'bought_date', 'note' => 'note');
    $allowed = array('priority' => array('essential', 'normal', 'unimportant'), 'status' => array('not_bought', 'buying', 'bought'), 'payMethod' => array('cash', 'check', 'snapppay', 'digipay'));
    foreach ($map as $api => $col) {
        if (!$r->has_param($api)) continue;
        $v = $g($api);
        if (in_array($col, array('price', 'paid_amount'), true)) { $f[$col] = max(0, intval($v)); continue; }
        if ($col === 'bought_date') {
            $s = trim((string) $v);
            if ($s === '' || $s === null) { $f[$col] = null; continue; }
            if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $s)) return new WP_Error('bad_date', "boughtDate invalid", array('status' => 400));
            $f[$col] = $s; continue;
        }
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

// ================= v1.3: installments, methods, incomes, assets, expenses, prices =================

function ash_sync_maybe_upgrade() {
    if (get_option('ash_sync_dbv') !== ASH_SYNC_VERSION) {
        ash_sync_activate();
        global $wpdb;
        $t = ash_sync_tables();
        $n = intval($wpdb->get_var("SELECT COUNT(*) FROM {$t['method']}"));
        if ($n === 0) {
            foreach (array('نقد', 'چکی', 'اسنپ‌پی', 'دیجی‌پی') as $m) {
                $wpdb->insert($t['method'], array('id' => ash_sync_sanitize_id(''), 'name' => $m));
            }
        }
        update_option('ash_sync_dbv', ASH_SYNC_VERSION);
    }
}
add_action('init', 'ash_sync_maybe_upgrade');

function ash_schemas() {
    return array(
        'installments' => array('t' => 'installment', 'req' => array('title', 'due_date'),
            'f' => array('title' => 'text', 'amount' => 'int', 'method' => 'text', 'due_date' => 'date', 'status' => 'status', 'note' => 'text'),
            'order' => 'due_date ASC'),
        'methods' => array('t' => 'method', 'req' => array('name'),
            'f' => array('name' => 'text'), 'order' => 'name ASC'),
        'incomes' => array('t' => 'income', 'req' => array('title', 'date'),
            'f' => array('title' => 'text', 'amount' => 'int', 'date' => 'date', 'repeat' => 'repeat', 'repeat_until' => 'date?', 'note' => 'text'),
            'order' => '`date` DESC'),
        'assets' => array('t' => 'asset', 'req' => array('title'),
            'f' => array('kind' => 'kind', 'title' => 'text', 'qty' => 'num', 'unit' => 'text', 'note' => 'text', 'value_toman' => 'int?')),
        'expenses' => array('t' => 'expense', 'req' => array('title'),
            'f' => array('title' => 'text', 'amount' => 'int', 'paid_amount' => 'int', 'group_name' => 'text', 'date' => 'date?', 'note' => 'text')),
    );
}

function ash_g_col($plural, $api) {
    if ($api === 'repeat') return 'repeat_mode';
    if ($plural === 'expenses' && $api === 'date') return 'exp_date';
    return $api;
}

function ash_g_validate($plural, $r, $is_create) {
    $schemas = ash_schemas();
    $spec = $schemas[$plural];
    $f = array();
    foreach ($spec['f'] as $api => $type) {
        $has = $r->has_param($api);
        if (!$has) {
            if ($is_create) {
                if ($api === 'status') $f['status'] = 'pending';
                elseif ($api === 'repeat') $f['repeat_mode'] = 'none';
                elseif ($api === 'kind') $f['kind'] = 'other';
            }
            continue;
        }
        $v = $r->get_param($api);
        $col = ash_g_col($plural, $api);
        if ($type === 'text') { $f[$col] = sanitize_text_field($v); }
        elseif ($type === 'int') { $f[$col] = max(0, intval($v)); }
        elseif ($type === 'int?') { $f[$col] = ($v === '' || $v === null) ? null : max(0, intval($v)); }
        elseif ($type === 'num') { $f[$col] = max(0, floatval($v)); }
        elseif ($type === 'date' || $type === 'date?') {
            $s = trim((string) $v);
            if ($s === '' && $type === 'date?') { $f[$col] = null; }
            elseif (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $s)) { return new WP_Error('bad_date', "$api invalid", array('status' => 400)); }
            else { $f[$col] = $s; }
        }
        elseif ($type === 'status') {
            if (!in_array($v, array('pending', 'paid'), true)) return new WP_Error('bad_value', 'status invalid', array('status' => 400));
            $f[$col] = $v;
        }
        elseif ($type === 'repeat') {
            if (!in_array($v, array('none', 'monthly'), true)) return new WP_Error('bad_value', 'repeat invalid', array('status' => 400));
            $f[$col] = $v;
        }
        elseif ($type === 'kind') {
            if (!in_array($v, array('gold', 'coin', 'dollar', 'toman', 'loan', 'other'), true)) return new WP_Error('bad_value', 'kind invalid', array('status' => 400));
            $f[$col] = $v;
        }
    }
    if ($is_create) {
        foreach ($spec['req'] as $rk) {
            if (!$r->has_param($rk) || trim((string) $r->get_param($rk)) === '') {
                return new WP_Error('bad_params', "$rk required", array('status' => 400));
            }
        }
        $f['id'] = ash_sync_sanitize_id($r->has_param('id') ? $r->get_param('id') : '');
        if (isset($f['created_at']) || $plural === 'installments') $f['created_at'] = time();
    }
    return $f;
}

function ash_g_map_row($row) {
    if (isset($row['repeat_mode'])) { $row['repeat'] = $row['repeat_mode']; unset($row['repeat_mode']); }
    if (array_key_exists('exp_date', $row)) { $row['date'] = $row['exp_date']; unset($row['exp_date']); }
    return $row;
}

function ash_g_list($plural) {
    global $wpdb;
    $t = ash_sync_tables();
    $schemas = ash_schemas();
    $tk = $schemas[$plural]['t'];
    $order = isset($schemas[$plural]['order']) ? (' ORDER BY ' . $schemas[$plural]['order']) : '';
    $rows = $wpdb->get_results("SELECT * FROM {$t[$tk]}" . $order, ARRAY_A);
    return rest_ensure_response(array_map('ash_g_map_row', $rows ? $rows : array()));
}

function ash_g_create($plural, $r) {
    global $wpdb;
    $t = ash_sync_tables();
    $schemas = ash_schemas();
    $tk = $schemas[$plural]['t'];
    $f = ash_g_validate($plural, $r, true);
    if (is_wp_error($f)) return $f;
    if (!$wpdb->insert($t[$tk], $f)) return new WP_Error('db', 'insert failed', array('status' => 500));
    return rest_ensure_response(array('id' => $f['id']));
}

function ash_g_update($plural, $r) {
    global $wpdb;
    $t = ash_sync_tables();
    $schemas = ash_schemas();
    $tk = $schemas[$plural]['t'];
    $id = ash_sync_sanitize_id($r['id']);
    $f = ash_g_validate($plural, $r, false);
    if (is_wp_error($f)) return $f;
    if (empty($f)) return new WP_Error('empty', 'nothing to update', array('status' => 400));
    $ok = $wpdb->update($t[$tk], $f, array('id' => $id));
    if ($ok === false) return new WP_Error('db', 'update failed', array('status' => 500));
    return rest_ensure_response(array('id' => $id, 'updated' => intval($ok)));
}

function ash_g_delete($plural, $r) {
    global $wpdb;
    $t = ash_sync_tables();
    $schemas = ash_schemas();
    $tk = $schemas[$plural]['t'];
    $id = ash_sync_sanitize_id($r['id']);
    $ok = $wpdb->delete($t[$tk], array('id' => $id));
    if ($ok === false) return new WP_Error('db', 'delete failed', array('status' => 500));
    return rest_ensure_response(array('id' => $id, 'deleted' => intval($ok)));
}

function ash_fetch_tgju($base) {
    $url = rtrim(trim($base), '/') . '/api/prices?json=1';
    $res = wp_remote_get($url, array('timeout' => 20));
    if (is_wp_error($res)) return null;
    $j = json_decode(wp_remote_retrieve_body($res), true);
    if (!isset($j['data']) || !is_array($j['data'])) return null;
    $d = $j['data'];
    $num = function ($keys) use ($d) {
        foreach ((array) $keys as $k) {
            if (isset($d[$k]['value']) && floatval($d[$k]['value']) > 0) return floatval($d[$k]['value']);
            // تطبیق نرم با بخشی از نام کلید، برای تفاوت نسخه‌ها
            foreach ($d as $dk => $dv) {
                if (stripos((string) $dk, (string) $k) !== false && isset($dv['value']) && floatval($dv['value']) > 0) return floatval($dv['value']);
            }
        }
        return 0;
    };
    $out = array('t' => time(), 'src' => 'tgju');
    $v = $num(array('price_dollar_rl', 'dollar')); if ($v > 0) $out['dollar_irt'] = round($v);
    $v = $num(array('crypto-tether', 'tether')); if ($v > 0) $out['tether_irt'] = round($v);
    elseif (isset($out['dollar_irt'])) $out['tether_irt'] = $out['dollar_irt'];
    $v = $num(array('geram18', 'geram_18')); if ($v > 0) $out['gold_gram_18'] = round($v);
    $v = $num(array('sekee', 'sekeb', 'seke_emami', 'seke_bahar')); if ($v > 0) $out['coin_full'] = round($v);
    $v = $num(array('nim', 'nimseke', 'sekenim')); if ($v > 0) $out['coin_half'] = round($v);
    $v = $num(array('rob', 'robseke', 'sekerob')); if ($v > 0) $out['coin_quarter'] = round($v);
    if (count($out) <= 2) return null;
    return $out;
}

function ash_fetch_market() {
    $tgju = get_option('ash_tgju_url', '');
    if (!$tgju && defined('ASH_TGJU_URL')) $tgju = ASH_TGJU_URL;
    if ($tgju) {
        $fx = ash_fetch_tgju($tgju);
        if ($fx) return $fx;
        // اگر سرویس tgju جواب نداد، به والکس برمی‌گردیم
    }
    $res = wp_remote_get('https://api.wallex.ir/v1/markets', array('timeout' => 15));
    if (is_wp_error($res)) return null;
    $j = json_decode(wp_remote_retrieve_body($res), true);
    if (!isset($j['result']['symbols']) || !is_array($j['result']['symbols'])) return null;
    $usd = 0; $paxg = 0;
    foreach ($j['result']['symbols'] as $s) {
        if (!isset($s['baseAsset'], $s['quoteAsset'], $s['stats']['lastPrice'])) continue;
        if ($s['baseAsset'] === 'USDT' && $s['quoteAsset'] === 'TMN') $usd = floatval($s['stats']['lastPrice']);
        if ($s['baseAsset'] === 'PAXG' && $s['quoteAsset'] === 'TMN') $paxg = floatval($s['stats']['lastPrice']);
    }
    if ($usd <= 0) return null;
    $out = array('dollar_irt' => round($usd), 'tether_irt' => round($usd), 't' => time(), 'src' => 'wallex');
    if ($paxg > 0) {
        // هر اونس ≈ 31.1035 گرم طلای خالص؛ عیار 18 = 75٪
        $gram18 = $paxg / 31.1034768 * 0.75;
        $out['gold_gram_18'] = round($gram18);
        // سکه تمام ≈ 8.133 گرم با عیار 900 + حدود ۴٪ حق ضرب
        $out['coin_full'] = round($paxg / 31.1034768 * 8.133 * 0.9 * 1.04);
    }
    return $out;
}

add_action('ash_refresh_fx', function () {
    $fx = ash_fetch_market();
    if ($fx) {
        set_transient('ash_fx_market', $fx, 1800);
        update_option('ash_fx_last', $fx, false);
    }
});

function ash_prices_get() {
    global $wpdb;
    $t = ash_sync_tables();
    $rows = $wpdb->get_results("SELECT pkey, pvalue, updated FROM {$t['price']}", ARRAY_A);
    $m = array();
    foreach ((array) $rows as $r) $m[$r['pkey']] = $r;
    // درخواست کاربر هیچ‌وقت منتظر سایت بازار نمی‌ماند: آخرین قیمت ذخیره‌شده را می‌دهد و بازخوانی به cron می‌رود
    $fx = get_transient('ash_fx_market');
    if ($fx === false) {
        $fx = get_option('ash_fx_last', null);
        if (!wp_next_scheduled('ash_refresh_fx')) wp_schedule_single_event(time(), 'ash_refresh_fx');
    }
    $out = array();
    foreach (array('dollar_irt', 'tether_irt', 'gold_gram_18', 'coin_full', 'coin_half', 'coin_quarter') as $k) {
        // مقدار دستی کاربر اولویت دارد؛ وگرنه خودکار (از tgju دقیق، از والکس تخمینی)
        if (isset($m[$k]) && floatval($m[$k]['pvalue']) > 0) {
            $out[$k] = array('value' => $m[$k]['pvalue'] + 0, 'auto' => false, 'exact' => true, 'updated' => intval($m[$k]['updated']));
        } elseif ($fx && isset($fx[$k])) {
            $out[$k] = array('value' => $fx[$k] + 0, 'auto' => true, 'exact' => (($fx['src'] ?? '') === 'tgju'), 'updated' => intval($fx['t']));
        } else {
            $out[$k] = array('value' => 0, 'auto' => false, 'exact' => false, 'updated' => 0);
        }
    }
    return rest_ensure_response($out);
}

function ash_prices_put($r) {
    $k = (string) $r->get_param('key');
    if (!in_array($k, array('dollar_irt', 'tether_irt', 'gold_gram_18', 'coin_full', 'coin_half', 'coin_quarter'), true)) {
        return new WP_Error('bad', 'invalid key', array('status' => 400));
    }
    $v = max(0, floatval($r->get_param('value')));
    global $wpdb;
    $t = ash_sync_tables();
    $wpdb->replace($t['price'], array('pkey' => $k, 'pvalue' => $v, 'updated' => time()));
    if ($k === 'dollar_irt') delete_transient('ash_fx_market');
    return rest_ensure_response(array('key' => $k, 'value' => $v));
}

add_action('rest_api_init', function () {
    $ns = 'ashiane/v1';
    register_rest_route($ns, '/prices', array(
        'methods' => 'GET', 'callback' => 'ash_prices_get', 'permission_callback' => 'ash_sync_can_read',
    ));
    register_rest_route($ns, '/prices', array(
        'methods' => 'PUT', 'callback' => 'ash_prices_put', 'permission_callback' => 'ash_sync_can_write',
    ));
    foreach (array_keys(ash_schemas()) as $plural) {
        register_rest_route($ns, '/' . $plural, array(
            'methods' => 'GET',
            'callback' => function () use ($plural) { return ash_g_list($plural); },
            'permission_callback' => 'ash_sync_can_read',
        ));
        register_rest_route($ns, '/' . $plural, array(
            'methods' => 'POST',
            'callback' => function ($r) use ($plural) { return ash_g_create($plural, $r); },
            'permission_callback' => 'ash_sync_can_write',
        ));
        register_rest_route($ns, '/' . $plural . '/(?P<id>[a-zA-Z0-9]+)', array(
            array(
                'methods' => 'PUT',
                'callback' => function ($r) use ($plural) { return ash_g_update($plural, $r); },
                'permission_callback' => 'ash_sync_can_write',
            ),
            array(
                'methods' => 'DELETE',
                'callback' => function ($r) use ($plural) { return ash_g_delete($plural, $r); },
                'permission_callback' => 'ash_sync_can_write',
            ),
        ));
    }
});
