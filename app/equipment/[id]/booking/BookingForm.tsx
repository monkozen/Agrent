
"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { notifyRental } from "@/lib/rentals/notify";
import { useToast } from "@/components/Toast";
import { T, useLang } from "@/lib/i18n";

const AGREEMENT_VERSION = "v1.0";

type Props = {
    equipmentId: string;
    equipmentName: string;
    location: string;
    dailyRate: number;
};

export default function BookingForm({
    equipmentId,
    equipmentName,
    location,
    dailyRate,
}: Props) {
  const { t } = useLang();
    const [startDate, setStartDate] = useState("");
    const [endDate, setEndDate] = useState("");
    const [startTime, setStartTime] = useState("");
    const [endTime, setEndTime] = useState("");
    const [note, setNote] = useState("");
    const [meetupLocation, setMeetupLocation] = useState("");
    const [accepted, setAccepted] = useState(false);
    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState("");
    const [messageKind, setMessageKind] = useState<"success" | "error" | "warning">("error");
    const [hasActiveRequest, setHasActiveRequest] = useState(false);
    const [checkingExisting, setCheckingExisting] = useState(true);

    const toast = useToast();

    useEffect(() => {
        let active = true;

        const checkExistingRequest = async () => {
            const supabase = createClient();
            const { data: auth } = await supabase.auth.getUser();

            if (!auth.user) {
                if (active) setCheckingExisting(false);
                return;
            }

            const { data } = await supabase
                .from("reservations")
                .select("id")
                .eq("renter_id", auth.user.id)
                .eq("equipment_id", equipmentId)
                .in("status", ["pending", "approved", "ongoing"])
                .limit(1);

            if (active) {
                setHasActiveRequest(Boolean(data?.length));
                setCheckingExisting(false);
            }
        };

        void checkExistingRequest();

        return () => {
            active = false;
        };
    }, [equipmentId]);

    const days =
        startDate && endDate && endDate >= startDate
            ? Math.round(
                (new Date(endDate + "T00:00:00").getTime() -
                    new Date(startDate + "T00:00:00").getTime()) /
                86400000
            ) + 1
            : 0;

    const total = days * dailyRate;

    const peso = (amount: number) =>
        "₱" + amount.toLocaleString("en-PH", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        });

    const submitBooking = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setMessage("");
        setMessageKind("error");

        if (hasActiveRequest) {
            setMessageKind("warning");
            setMessage("You already have an active rental request for this equipment. Check My Rentals instead of submitting another request.");
            return;
        }
        if (meetupLocation.trim().length > 0 && meetupLocation.trim().length < 5) {
            toast({ type: "error", title: "Meetup location is too short", description: "Enter at least 5 characters, or leave the optional field blank." });
            return;
        }
        if (!days || !startTime || !endTime) {
            toast({
                type: "error",
                title: "Check your dates and times",
                description: "Please provide valid rental dates and times.",
            });
            return;
        }

        if (startDate === endDate && endTime <= startTime) {
            toast({
                type: "error",
                title: "Check your return time",
                description: "Return time must be later than pickup time.",
            });
            return;
        }

        if (!accepted) {
            toast({
                type: "error",
                title: "Agreement required",
                description: "You must accept the rental agreement.",
            });
            return;
        }

        setLoading(true);

        const supabase = createClient();
        const { data: userData, error: authError } =
            await supabase.auth.getUser();

        if (authError || !userData.user) {
            toast({
                type: "error",
                title: "Please log in first",
                description: "Please log in before requesting a rental.",
                href: "/login",
                actionLabel: "Login",
            });
            setLoading(false);
            return;
        }

        const { data: existing } = await supabase.from("reservations").select("id")
            .eq("renter_id", userData.user.id).eq("equipment_id", equipmentId)
            .in("status", ["pending", "approved", "ongoing"]).limit(1);
        if (existing?.length) {
            setHasActiveRequest(true);
            setMessageKind("warning");
            setMessage("You already have an active rental request for this equipment. Check My Rentals instead of submitting another request.");
            setLoading(false);
            return;
        }

        const { data: reservationId, error } = await supabase.rpc("create_rental_request", {
            p_equipment_id: equipmentId,
            p_start_date: startDate,
            p_end_date: endDate,
            p_start_time: startTime,
            p_end_time: endTime,
            p_renter_note: note.trim() || null,
            p_agreement_version: AGREEMENT_VERSION,
            p_accept_agreement: accepted,
        });

        if (error) {
            console.error("Booking error:", error.message);

            const duplicate = error.message?.toLowerCase().includes("already have an active request");

            setMessageKind(duplicate ? "warning" : "error");
            setMessage(
                duplicate
                    ? "You already have an active rental request for this equipment. Check My Rentals instead."
                    : "Could not submit your request. The equipment may no longer be available. Please try again."
            );

            if (duplicate) setHasActiveRequest(true);

            toast({
                type: "error",
                title: duplicate ? "Request already exists" : "Could not submit your request",
                description: duplicate
                    ? "Check My Rentals for your existing request."
                    : "The equipment may no longer be available. Please try again.",
            });
        } else {
            if (reservationId) void notifyRental(reservationId, "request_submitted");
            let meetupMessage = "";
            if (reservationId && meetupLocation.trim()) {
                const { error: meetupError } = await supabase.rpc("farmer_propose_meetup", {
                    p_reservation_id: reservationId,
                    p_location: meetupLocation.trim(),
                });
                if (meetupError) {
                    console.error("Meetup proposal error:", meetupError.message);
                    meetupMessage = " Your rental request was sent, but the preferred meetup location could not be attached. You can propose it later in My Rentals.";
                }
            }

            setMessageKind("success");
            setMessage("Rental request submitted successfully! You can track its status under My Rentals." + meetupMessage);
            setHasActiveRequest(true);

            toast({
                title: "Request sent successfully",
                description: "The owner will review your request. You can track it in My Rentals.",
                href: "/dashboard/farmer/rentals",
                actionLabel: "View My Rentals",
            });

            setStartDate("");
            setEndDate("");
            setStartTime("");
            setEndTime("");
            setNote("");
            setMeetupLocation("");
            setAccepted(false);
        }

        setLoading(false);
    };

    return (
        <section className="mt-8 rounded-xl border border-gray-200 bg-white p-5">
            <h2 className="text-lg font-bold text-gray-900">
                <T k="Request to Rent" />
            </h2>

            <p className="mt-1 text-sm text-gray-500">
                {peso(dailyRate)} <T k="per day" />
            </p>

            <form onSubmit={submitBooking} className="mt-5 space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                    <label className="block text-sm font-medium text-gray-700">
                        <T k="Pickup date" />
                        <input
                            type="date"
                            required
                            min={new Date().toLocaleDateString("en-CA")}
                            value={startDate}
                            onChange={(e) => setStartDate(e.target.value)}
                            className="mt-1 w-full rounded-lg border border-gray-300 p-2.5"
                        />
                    </label>

                    <label className="block text-sm font-medium text-gray-700">
                        <T k="Return date" />
                        <input
                            type="date"
                            required
                            min={startDate || new Date().toLocaleDateString("en-CA")}
                            value={endDate}
                            onChange={(e) => setEndDate(e.target.value)}
                            className="mt-1 w-full rounded-lg border border-gray-300 p-2.5"
                        />
                    </label>

                    <label className="block text-sm font-medium text-gray-700">
                        <T k="Pickup time" />
                        <input
                            type="time"
                            required
                            value={startTime}
                            onChange={(e) => setStartTime(e.target.value)}
                            className="mt-1 w-full rounded-lg border border-gray-300 p-2.5"
                        />
                    </label>

                    <label className="block text-sm font-medium text-gray-700">
                        <T k="Return time" />
                        <input
                            type="time"
                            required
                            value={endTime}
                            onChange={(e) => setEndTime(e.target.value)}
                            className="mt-1 w-full rounded-lg border border-gray-300 p-2.5"
                        />
                    </label>
                </div>

                <label className="block text-sm font-medium text-gray-700">
                    Preferred meetup location (optional)
                    <input
                        type="text"
                        value={meetupLocation}
                        onChange={(e) => setMeetupLocation(e.target.value)}
                        maxLength={300}
                        placeholder="Suggest a pickup or meeting place"
                        className="mt-1 w-full rounded-lg border border-gray-300 p-3"
                    />
                    <span className="mt-1 block text-xs font-normal text-gray-500">The owner can accept this location or suggest another one after receiving your request.</span>
                </label>

                <label className="block text-sm font-medium text-gray-700">
                    <T k="Note to equipment owner (optional)" />
                    <textarea
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        rows={3}
                        maxLength={1000}
                        placeholder={t("Add any questions or details...")}
                        className="mt-1 w-full rounded-lg border border-gray-300 p-3"
                    />
                </label>

                <div className="rounded-lg bg-gray-50 p-4 text-sm">
                    <h3 className="font-semibold text-gray-900">
                        <T k="Rental Summary" />
                    </h3>
                    <div className="mt-3 space-y-2 text-gray-600">
                        <p><T k="Equipment:" /> <strong>{equipmentName}</strong></p>
                        <p><T k="Location:" /> {location}</p>
                        <p><T k="Duration:" /> {days || 0} <T k="day(s)" /></p>
                        <p><T k="Daily rate:" /> {peso(dailyRate)}</p>
                        <p><T k="Payment: Cash paid directly to the equipment owner" /></p>
                        <div className="border-t border-gray-200 pt-2">
                            <p className="text-base font-bold text-green-800">
                                <T k="Estimated total:" /> {peso(total)}
                            </p>
                        </div>
                    </div>
                </div>

                <div className="rounded-lg border border-gray-200 p-4 text-sm text-gray-600">
                    <h3 className="font-semibold text-gray-900">
                        <T k="Rental Agreement —" /> {AGREEMENT_VERSION} <T k="(Farmer signature)" />
                    </h3>
                    <ul className="mt-2 list-disc space-y-1 pl-5">
                        <li><T k="The equipment remains the owner's property and may not be sold, lent, transferred, or subleased." /></li>
                        <li><T k="Use the equipment only for the agreed purpose, follow operating and safety instructions, and do not modify or tamper with it." /></li>
                        <li><T k="Take reasonable care and promptly report faults, accidents, loss, or damage." /></li>
                        <li><T k="Pre-existing defects and ordinary wear are not automatically chargeable. Responsibility for damage depends on evidence and its cause." /></li>
                        <li><T k="Return the equipment at the agreed date and time. Extensions require the owner's prior approval." /></li>
                        <li><T k="Any deposit or late fee must be separately disclosed and agreed before signing." /></li>
                        <li><T k="Both parties must meet in person, inspect the equipment, and sign the printed handover and return receipt." /></li>
                        <li><T k="Payment is cash paid directly to the equipment owner. AgRent does not collect or verify payment." /></li>
                        <li><T k="Changes to the signed agreement require a new version accepted by both parties." /></li>
                    </ul>

                    <label className="mt-4 flex items-start gap-2">
                        <input
                            type="checkbox"
                            checked={accepted}
                            onChange={(e) => setAccepted(e.target.checked)}
                            className="mt-1"
                        />
                        <span>
                            <T k="I have read these terms and electronically sign this rental request. I understand the owner must countersign before the booking is approved." />
                        </span>
                    </label>
                </div>

                {hasActiveRequest && !message && (
                    <div className="rounded-xl border-2 border-amber-300 bg-amber-50 p-4 text-amber-950" role="status">
                        <p className="text-base font-extrabold"><T k="ACTIVE REQUEST ALREADY EXISTS" /></p>
                        <p className="mt-1 text-sm">
                            <T k="You already requested this equipment. Open My Rentals to check its status. You cannot submit another request for the same listing while this one is active." />
                        </p>
                    </div>
                )}

                {message && (
                    <div
                        role="status"
                        aria-live="polite"
                        className={`rounded-xl border-2 p-4 ${messageKind === "success"
                                ? "border-green-300 bg-green-50 text-green-950"
                                : messageKind === "warning"
                                    ? "border-amber-300 bg-amber-50 text-amber-950"
                                    : "border-red-200 bg-red-50 text-red-900"
                            }`}
                    >
                        <p className="text-base font-extrabold uppercase tracking-wide">
                            {messageKind === "success"
                                ? t("RENTAL REQUEST SUBMITTED")
                                : messageKind === "warning"
                                    ? t("REQUEST ALREADY EXISTS")
                                    : t("UNABLE TO SUBMIT REQUEST")}
                        </p>
                        <p className="mt-1 text-sm font-medium leading-6"><T k={String(message)} /></p>
                    </div>
                )}
                <button
                    type="submit"
                    disabled={loading || !accepted || hasActiveRequest || checkingExisting}
                    className="w-full rounded-lg bg-green-700 px-4 py-3 font-semibold text-white hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                    {checkingExisting ? t("Checking existing requests...") : loading ? t("Submitting...") : hasActiveRequest ? t("Active Request Exists") : t("Submit Rental Request")}
                </button>
            </form>
        </section>
    );
}
