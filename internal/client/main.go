package client

import (
	"context"
	"flag"
	"fmt"
	"io"
	"os"
	"os/signal"
	"path/filepath"
	"runtime"
	"strings"
	"time"
)

type language string

func (l language) t(sv, en string) string {
	if l == "sv" {
		return sv
	}
	return en
}
func usage(l language) {
	fmt.Println("QReady", pkg.Version, "·", l.t("Skapat av Johan Caripson", "Created by Johan Caripson"))
	fmt.Println(l.t("Kör som vanlig användare. Välj en ny målmapp. Använd aldrig privata nycklar eller rå konfiguration.", "Run as a regular user. Choose a new output directory. Never use private keys or raw configuration."))
	fmt.Println(`qready help --lang sv|en
qready doctor --out DIR
qready serve --lang sv|en [--port 4173]
qready demo --out DIR [--cbom]
qready preview --file FILE | --host HOST
qready inventory --file FILE --out DIR --confirm [--cbom]
qready tls --host HOST --out DIR --authorized --confirm [--cbom]
qready report --file FILE --out DIR --confirm [--cbom]`)
	fmt.Println(l.t("Alla lägen stöder --lang sv eller en. Filen måste vara ett enda publikt certifikat eller QReady-Metadata-1. TLS kräver eget eller godkänt mål. Ingen automatisk uppdatering.", "All modes accept --lang sv or en. Inventory takes one public certificate or QReady-Metadata-1. TLS requires an owned or authorised host. No automatic updates."))
}
func Run(args []string) int {
	lang := language("en")
	if len(args) == 0 {
		usage(lang)
		return 0
	}
	flags := flag.NewFlagSet("qready", flag.ContinueOnError)
	flags.SetOutput(io.Discard)
	mode := strings.ToLower(args[0])
	var input, out, host, locale string
	port := flags.Int("port", 4173, "")
	var authorized, confirm, withBom bool
	flags.StringVar(&locale, "lang", "en", "")
	flags.StringVar(&out, "out", "", "")
	flags.StringVar(&input, "file", "", "")
	flags.StringVar(&host, "host", "", "")
	flags.BoolVar(&confirm, "confirm", false, "")
	flags.BoolVar(&authorized, "authorized", false, "")
	flags.BoolVar(&withBom, "cbom", false, "")
	if flags.Parse(args[1:]) != nil || flags.NArg() != 0 || locale != "sv" && locale != "en" {
		usage(lang)
		return 2
	}
	lang = language(locale)
	invalid := func() int {
		fmt.Fprintln(os.Stderr, lang.t("Ogiltigt val eller underlag. Läs hjälpen och kontrollera omfattning och tillstånd.", "Invalid choice or input. See help and verify scope and permission."))
		return 2
	}
	allowed := map[string]string{
		"serve": "port", "doctor": "out", "preview": "host file out", "demo": "out cbom", "report": "file out confirm cbom", "inventory": "file out confirm cbom", "tls": "host out authorized confirm cbom",
	}
	conflict := false
	flags.Visit(func(f *flag.Flag) {
		if f.Name != "lang" && !strings.Contains(" "+allowed[mode]+" ", " "+f.Name+" ") {
			conflict = true
		}
	})
	if conflict {
		return invalid()
	}
	if mode == "serve" {
		return serve(lang, *port)
	}
	if mode == "help" || mode == "--help" || mode == "-h" {
		usage(lang)
		return 0
	}
	if host != "" && !validHost(host) || input != "" && host != "" {
		return invalid()
	}
	if mode == "preview" {
		if host == "" && input == "" {
			return invalid()
		}
		if host != "" {
			fmt.Println(lang.t("En TLS-anslutning på port 443. DNS-uppslag och tjänsten får värdnamnet. Endast protokoll, grupp, validering och publik certifikatmetadata i rapporten.", "One TLS connection on port 443. DNS and the service receive the hostname. Only protocol, group, validation and public certificate metadata enter the report."), host)
		} else {
			fmt.Println(lang.t("En uttryckligen vald lokal fil. Endast publika metadata. Ingen nätkontakt.", "One selected local file. Public metadata only. No network activity."), filepath.Ext(input))
		}
		fmt.Println(lang.t("Utdata i ny mapp · HTML, JSON och CSV. Valfri CBOM. Inget har lästs eller skrivits. Avsluta här för att avbryta.", "Output in a new directory · HTML, JSON and CSV. Optional CBOM. Nothing read or written. Stop here to cancel."))
		return 0
	}
	if mode == "doctor" {
		fmt.Println("QReady", pkg.Version, runtime.GOOS, runtime.GOARCH, runtime.Version(), "· TLS 1.3 · CurveID")
		if out == "" {
			return 0
		}
		if _, err := os.Lstat(out); !os.IsNotExist(err) {
			return invalid()
		}
		tmp, err := os.CreateTemp(filepath.Dir(filepath.Clean(out)), ".qready-check-")
		if err != nil {
			return invalid()
		}
		tmp.Close()
		if os.Remove(tmp.Name()) != nil {
			return 3
		}
		fmt.Println(lang.t("Målmappens överordnade katalog är skrivbar.", "Output parent directory is writable."))
		return 0
	}
	if out == "" || mode != "demo" && !confirm {
		return invalid()
	}
	if _, err := os.Lstat(out); !os.IsNotExist(err) {
		return invalid()
	}
	var r report
	var err error
	switch mode {
	case "demo":
		if host != "" || input != "" {
			return invalid()
		}
		r = demo()
	case "inventory", "report":
		if input == "" {
			return invalid()
		}
		if mode == "report" {
			r, err = readReport(input)
		} else {
			r, err = inventory(input, now())
		}
		if err != nil {
			return invalid()
		}
	case "tls":
		if !authorized || host == "" {
			return invalid()
		}
		ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt)
		defer stop()
		wait, cancel := context.WithTimeout(ctx, 8*time.Second)
		defer cancel()
		var issue string
		r, issue = measure(wait, host)
		if issue != "" {
			fmt.Fprintln(os.Stderr, lang.t("Kontrollen avbröts. Kontrollera domän och DNS.", "Check stopped. Verify domain and DNS."))
			return 2
		}
		if ctx.Err() != nil {
			return 130
		}
	default:
		return invalid()
	}
	if err = writeResults(out, r, lang, withBom); err != nil {
		fmt.Fprintln(os.Stderr, lang.t("Kunde inte spara. Välj en ny skrivbar mapp.", "Could not save. Choose a new writable directory."))
		return 3
	}
	fmt.Printf("%d %s %d %s · report.html · report.json · actions.csv\n", r.reviewed(), lang.t("av", "of"), len(r.Assessments), lang.t("kontroller bedömda", "checks assessed"))
	if mode != "demo" && r.reviewed() != len(r.Assessments) {
		return 1
	}
	return 0
}
