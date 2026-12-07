import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { SignUp } from "@/components/auth/sign-up";
import { AuthFrame } from "@/components/auth/auth-frame";

/**
 * ArtemisStudio Creator Sign-Up Page.
 * Renders registration card with automated session initialization.
 */
export default async function SignUpPage() {
  const t = await getTranslations("auth");

  return (
    <AuthFrame
      footer={
        <>
          {t("signUpPage.hasAccount")}{" "}
          <Link
            href="/sign-in"
            className="font-medium text-foreground underline-offset-4 hover:underline"
          >
            {t("signUpPage.signIn")}
          </Link>
        </>
      }
    >
      <SignUp />
    </AuthFrame>
  );
}
