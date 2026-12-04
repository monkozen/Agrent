
"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/Toast";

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
    const [startDate, setStartDate] = useState("");
    const [endDate, setEndDate] = useState("");
    const [startTime, setStartTime] = useState("");
    const [endTime, setEndTime] = useState("");
    const [note, setNote] = useState("");
    const [accepted, setAccepted] = useState(false);
    const [loading, setLoading] = useState(false);
    const toast = useToast();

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

        const { error } = await supabase.from("reservations").insert({
            renter_id: userData.user.id,
            equipment_id: equipmentId,
            start_date: startDate,
            end_date: endDate,
            start_time: startTime,
            end_time: endTime,
            rental_days: days,
            daily_rate: dailyRate,
            estimated_total: total,
            renter_note: note.trim() || null,
            status: "pending",
            agreement_version: AGREEMENT_VERSION,
            agreement_accepted_at: new Date().toISOString(),
        });

        if (error) {
            console.error("Booking error:", error.message);
            toast({
                type: "error",
                title: "Could not submit your request",
                description:
                    "The equipment may no longer be available. Please try again.",
            });
        } else {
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
            setAccepted(false);
        }

        setLoading(false);
    };

    return (
        <section className="mt-8 rounded-xl border border-gray-200 bg-white p-5">
            <h2 className="text-lg font-bold text-gray-900">
                Request to Rent
            </h2>

            <p className="mt-1 text-sm text-gray-500">
                {peso(dailyRate)} per day
            </p>

            <form onSubmit={submitBooking} className="mt-5 space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                    <label className="block text-sm font-medium text-gray-700">
                        Pickup date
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
                        Return date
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
                        Pickup time
                        <input
                            type="time"
                            required
                            value={startTime}
                            onChange={(e) => setStartTime(e.target.value)}
                            className="mt-1 w-full rounded-lg border border-gray-300 p-2.5"
                        />
                    </label>

                    <label className="block text-sm font-medium text-gray-700">
                        Return time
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
                    Note to equipment owner (optional)
                    <textarea
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        rows={3}
                        maxLength={1000}
                        placeholder="Add any questions or details..."
                        className="mt-1 w-full rounded-lg border border-gray-300 p-3"
                    />
                </label>

                <div className="rounded-lg bg-gray-50 p-4 text-sm">
                    <h3 className="font-semibold text-gray-900">
                        Rental Summary
                    </h3>
                    <div className="mt-3 space-y-2 text-gray-600">
                        <p>Equipment: <strong>{equipmentName}</strong></p>
                        <p>Location: {location}</p>
                        <p>Duration: {days || 0} day(s)</p>
                        <p>Daily rate: {peso(dailyRate)}</p>
                        <div className="border-t border-gray-200 pt-2">
                            <p className="text-base font-bold text-green-800">
                                Estimated total: {peso(total)}
                            </p>
                        </div>
                    </div>
                </div>

                <div className="rounded-lg border border-gray-200 p-4 text-sm text-gray-600">
                    <h3 className="font-semibold text-gray-900">
                        Rental Agreement — {AGREEMENT_VERSION}
                    </h3>
                    <ul className="mt-2 list-disc space-y-1 pl-5">
                        <li>Your request is subject to the owner's approval.</li>
                        <li>You agree to follow the agreed pickup and return schedule.</li>
                        <li>You agree to return the equipment in the condition received, excluding normal wear.</li>
                        <li>The estimated total is based on the listed daily rate and rental duration.</li>
                        <li>Submitting a request does not guarantee availability.</li>
                    </ul>

                    <label className="mt-4 flex items-start gap-2">
                        <input
                            type="checkbox"
                            checked={accepted}
                            onChange={(e) => setAccepted(e.target.checked)}
                            className="mt-1"
                        />
                        <span>
                            I have read and agree to the rental agreement.
                        </span>
                    </label>
                </div>

                <button
                    type="submit"
                    disabled={loading || !accepted}
                    className="w-full rounded-lg bg-green-700 px-4 py-3 font-semibold text-white hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                    {loading ? "Submitting..." : "Submit Rental Request"}
                </button>
            </form>
        </section>
    );
}
