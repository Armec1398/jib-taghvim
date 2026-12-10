# آشیانه — لیست خرید خانوادگی (React Native + Expo + WordPress API)

مینیمال، فارسی و راست‌چین، فونت وزیرمتن، پالت: شیری `#FFF8F0` / صورتی پاستلی `#FFDCE5` / رز `#E79FB2` / گیلاسی `#A4133C` / زرشکی `#5C0811`

## معماری
- **دیتا فقط روی سرور است** (وردپرس `app.mrezaarmanian.ir` + افزونه همراه `wp-plugin/ashiane-sync/`)
- روی گوشی فقط یوزر و توکن می‌ماند (SecureStore)؛ لیست‌ها همیشه از سرور می‌آیند
- احراز هویت: شماره موبایل + رمز (ثبت‌نام، ورود، فراموشی، تغییر رمز — همه API وردپرسی)
- هر نفر یوزر جدا؛ دیتا مشترک و همگام بین همه
- عکس و رسید به کتابخانه وردپرس آپلود می‌شود
- اپ فقط آنلاین کار می‌کند؛ یادآور روزانه محلی روی گوشی
- پکیج اندروید: `com.armec.ashiane`

## امکانات
- ورود / ثبت‌نام با موبایل / فراموشی رمز (لینک ایمیلی) / تغییر رمز
- دسته → زیرمنو → کالا (افزودن / ویرایش / حذف روی سرور، حذف آبشاری)
- عکس، اولویت رنگی، وضعیت، فروشگاه + قیمت + مبلغ پرداخت‌شده، نقد / چکی / اسنپ‌پی / دیجی‌پی، رسید، یادداشت
- صفحه مالی (تومان) + یادآور روزانه + حساب کاربری

## انتشار APK
```bash
git push   # به main — ورک‌فلو Build Android APK اجرا می‌شود
```
فایل `ashiane-release-apk` را از Artifacts همان ران دانلود کن. نصب اول نیاز به حذف نسخه قبلی دارد (پکیج عوض شده).

## API وردپرس (افزونه ashiane-sync)
```
POST /wp-json/ashiane/v1/auth/register {username, password, email?}  → {token, user}
POST /wp-json/ashiane/v1/auth/login {username, password}             → {token, user}
POST /wp-json/ashiane/v1/auth/forgot {username}                      → {ok}
PUT  /wp-json/ashiane/v1/auth/password {new_password}                → {ok} (با توکن)
GET  /wp-json/ashiane/v1/state
POST /wp-json/ashiane/v1/{categories,subs,items}
PUT /wp-json/ashiane/v1/{categories,subs,items}/{id}
DELETE .../{id}   (حذف دسته/زیرمنو آبشاری است)
```
خواندن: لاگین لازم. نوشتن: دسترسی `edit_posts`.
