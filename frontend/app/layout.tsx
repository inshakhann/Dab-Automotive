import {cookies} from "next/headers";
import {LanguageProvider} from "../lib/language";
import StoreProvider from "../lib/StoreProvider";
import localFont from "next/font/local";
import "./theme.css";
import "./layout.css";
import "./motion.css";

const display = localFont({
  src: "../node_modules/@fontsource-variable/plus-jakarta-sans/files/plus-jakarta-sans-latin-wght-normal.woff2",
  variable: "--jakarta",
  weight: "200 800",
  display: "swap",
});
const body = localFont({
  src: "../node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2",
  variable: "--inter",
  weight: "100 900",
  display: "swap",
});
const mono = localFont({
  src: "../node_modules/@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2",
  variable: "--jetbrains",
  weight: "100 800",
  display: "swap",
});

export const metadata = {
  title: "DAB Automotive · Workshop & parts",
  description: "Book a service, follow repairs and shop for compatible parts.",
};
export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const urdu=(await cookies()).get("dab_ui")?.value==="ur";
  return (
    <html
      lang={urdu?"ur":"en"} dir={urdu?"rtl":"ltr"}
      className={[display.variable, body.variable, mono.variable].join(" ")}
    >
      <body>
        <StoreProvider>
          <LanguageProvider urdu={urdu}>{children}</LanguageProvider>
        </StoreProvider>
      </body>
    </html>
  );
}
