"use client";

import { createContext, type ReactNode, useContext, useEffect, useSyncExternalStore } from "react";

export type Lang = "en" | "fil";

/* English text is the key, so only the Filipino side has to be written.
   Translate presentation only: database values (pending, approved...) stay in English. */
const fil: Record<string, string> = {
  // Navigation, roles, account menu
  "Dashboard": "Dashboard", "Browse Equipment": "Maghanap ng Kagamitan", "AI Recommendation": "Rekomendasyon ng AI",
  "Compare Equipment": "Paghambingin ang Kagamitan", "My Rentals": "Aking mga Renta", "Favorites": "Mga Paborito",
  "My Equipment": "Aking Kagamitan", "Add Equipment": "Magdagdag ng Kagamitan", "Rental Requests": "Mga Kahilingan sa Renta",
  "Earnings": "Kita", "Profile": "Profile", "Users": "Mga User", "Equipment Listings": "Mga Listahan ng Kagamitan",
  "Rental Monitoring": "Pagsubaybay sa Renta", "Reports": "Mga Ulat", "Settings": "Mga Setting", "Log Out": "Mag-log Out",
  "Menu": "Menu", "Farmer": "Magsasaka", "Equipment Owner": "May-ari ng Kagamitan", "Administrator": "Tagapangasiwa",
  "Home": "Home", "Equipment": "Kagamitan", "Login": "Mag-log In", "Sign Up": "Mag-sign Up",
  // Statuses
  "Pending": "Naghihintay", "Approved": "Aprubado", "Ongoing": "Ginagamit na", "Completed": "Tapos na",
  "Rejected": "Hindi Inaprubahan", "Cancelled": "Kinansela", "Available": "Magagamit", "Rented": "Naka-renta",
  "Reserved": "Nakareserba", "Maintenance": "Kinukumpuni", "Unavailable": "Hindi Magagamit", "Archived": "Naka-archive",
  // Rental timeline
  "Request sent": "Naipadala ang kahilingan", "Owner review": "Sinusuri ng may-ari", "In use": "Ginagamit",
  "The owner has your request and will answer soon. You can still cancel it.": "Natanggap na ng may-ari ang iyong kahilingan at sasagot siya sa lalong madaling panahon. Maaari mo pa itong kanselahin.",
  "Next: the owner approves or rejects it.": "Susunod: aaprubahan o tatanggihan ito ng may-ari.",
  "The owner said yes. Get ready for your start date.": "Pumayag ang may-ari. Maghanda para sa petsa ng simula.",
  "Next: use the equipment on your start date.": "Susunod: gamitin ang kagamitan sa petsa ng simula.",
  "You are renting this equipment now.": "Ginagamit mo na ang kagamitang ito.",
  "Next: return it on the end date.": "Susunod: ibalik ito sa petsa ng pagtatapos.",
  "This rental is finished. Thank you!": "Tapos na ang renta na ito. Salamat!",
  "The owner could not accept this request. You can look for other equipment.": "Hindi natanggap ng may-ari ang kahilingang ito. Maaari kang maghanap ng ibang kagamitan.",
  "You cancelled this request.": "Kinansela mo ang kahilingang ito.",
  // My Rentals
  "Track the equipment you requested and rented.": "Subaybayan ang mga kagamitang hiniling at inarkila mo.",
  "Waiting for owner": "Naghihintay sa may-ari", "All": "Lahat", "Estimated total": "Tinatayang kabuuan", "days": "araw",
  "View": "Tingnan", "Cancel": "Kanselahin", "Cancelling...": "Kinakansela...", "Nothing here yet.": "Wala pa rito.",
  "Cancellation failed. The reservation may no longer be pending.": "Hindi nakansela. Maaaring hindi na naghihintay ang reserbasyon.",
  // My Equipment
  "Manage the equipment you listed for rent.": "Pamahalaan ang mga kagamitang inilista mo para arkilahin.",
  "Search by name, brand or model": "Maghanap ayon sa pangalan, brand o modelo", "All status": "Lahat ng katayuan",
  "All categories": "Lahat ng kategorya", "Newest": "Pinakabago", "Price: low to high": "Presyo: mababa hanggang mataas",
  "Price: high to low": "Presyo: mataas hanggang mababa", "Clear": "I-clear", "results": "resulta", "Rented out": "Naka-renta",
  "Under maintenance": "Kinukumpuni", "No equipment matches your search.": "Walang kagamitang tumutugma sa iyong hinahanap.",
  "No equipment listings yet": "Wala pang listahan ng kagamitan", "Add your first equipment listing to get started.": "Idagdag ang una mong listahan ng kagamitan para magsimula.",
  "Unable to load your equipment. Please refresh the page.": "Hindi na-load ang iyong kagamitan. Paki-refresh ang pahina.",
  // Owner public profile
  "Active listings": "Mga aktibong listahan", "Equipment by": "Kagamitan ni", "No active listings right now.": "Walang aktibong listahan ngayon.",
  "Contact details are shared only after a rental is approved.": "Ibinabahagi lamang ang contact details kapag naaprubahan na ang renta.",
  "Equipment Owner profile": "Profile ng May-ari", "Back to equipment": "Bumalik sa kagamitan", "Posted by": "Inilista ni",
  // Notifications
  "Request sent successfully": "Matagumpay na naipadala ang kahilingan",
  "The owner will review your request. You can track it in My Rentals.": "Susuriin ng may-ari ang iyong kahilingan. Masusubaybayan mo ito sa Aking mga Renta.",
  "View My Rentals": "Tingnan ang Aking mga Renta", "Close": "Isara",
  // Admin rental reports
  "Rental Reports": "Mga Ulat sa Renta", "All rentals on the platform.": "Lahat ng renta sa platform.",
  "Total rentals": "Kabuuang renta", "Active rentals": "Mga aktibong renta", "Completed value": "Halaga ng natapos na renta",
  "Search equipment, farmer or owner": "Maghanap ng kagamitan, magsasaka o may-ari", "No rentals found.": "Walang nahanap na renta.",
  "Show more": "Magpakita pa", "Owner": "May-ari", "Dates": "Petsa", "Total": "Kabuuan", "Status": "Katayuan",
  // Admin rental monitoring
  "Keep an eye on rentals that are still in progress.": "Subaybayan ang mga rentang kasalukuyang isinasagawa.",
  "Needs attention": "Kailangan ng aksyon", "Active now": "Aktibo ngayon", "Starting soon": "Magsisimula na",
  "Live rentals": "Mga kasalukuyang renta", "All live": "Lahat ng kasalukuyan", "Note": "Tala",
  "Nothing needs attention right now.": "Walang kailangang aksyunan ngayon.",
  "No rentals are in progress right now.": "Walang rentang isinasagawa ngayon.",
  "No rentals are starting soon.": "Walang rentang malapit nang magsimula.",
  "No live rentals.": "Walang kasalukuyang renta.",
  "Overdue": "Lampas na sa takdang oras", "Waiting": "Naghihintay", "Start date passed": "Lampas na ang petsa ng simula",
  "Ends today": "Magtatapos ngayon", "Ends in": "Magtatapos sa", "Starts today": "Magsisimula ngayon", "Starts in": "Magsisimula sa",
  "Awaiting owner": "Naghihintay sa may-ari", "day": "araw",
  // Landing page
  "Agricultural equipment rental": "Pagrenta ng Kagamitang Pansakahan",
  "Rent the farm equipment you need, when you need it.": "Umarkila ng kagamitang pansakahan na kailangan mo, kapag kailangan mo.",
  "Agrent connects farmers with equipment owners, so you can find, compare and book machines without buying them.": "Pinag-uugnay ng Agrent ang mga magsasaka at may-ari ng kagamitan, para makahanap, makapaghambing at makapag-book ka ng makina nang hindi bumibili.",
  "Create Free Account": "Gumawa ng Libreng Account",
  "Tractors": "Mga Traktora", "Harvesters": "Mga Harvester", "Sprayers": "Mga Sprayer",
  "How it works": "Paano ito gumagana",
  "Three simple steps from search to harvest.": "Tatlong simpleng hakbang mula paghahanap hanggang anihan.",
  "Find equipment": "Maghanap ng kagamitan",
  "Browse tractors, harvesters, planters and more from owners near you.": "Tingnan ang mga traktora, harvester, planter at iba pa mula sa mga may-ari malapit sa iyo.",
  "Send a request": "Magpadala ng kahilingan",
  "Pick your dates and send a rental request to the owner.": "Piliin ang iyong mga petsa at magpadala ng kahilingan sa renta sa may-ari.",
  "Get to work": "Magsimula nang magtrabaho",
  "Once approved, use the equipment and focus on your harvest.": "Kapag naaprubahan, gamitin ang kagamitan at tumutok sa iyong ani.",
  "Why choose Agrent": "Bakit piliin ang Agrent",
  "AI recommendations": "Mga rekomendasyon ng AI",
  "Tell us your crop, activity and budget, and we suggest the best equipment for you.": "Sabihin ang iyong pananim, gawain at badyet, at magmumungkahi kami ng pinakamainam na kagamitan para sa iyo.",
  "Compare equipment": "Paghambingin ang kagamitan",
  "Put equipment side by side to see price, power and condition clearly.": "Ihambing nang magkatabi ang kagamitan para makita nang malinaw ang presyo, lakas at kondisyon.",
  "Verified listings": "Beripikadong mga listahan",
  "Every listing is reviewed by an administrator before farmers can see it.": "Sinusuri ng tagapangasiwa ang bawat listahan bago ito makita ng mga magsasaka.",
  "Earn from idle machines": "Kumita mula sa mga makinang hindi ginagamit",
  "Equipment owners list their machines and earn while they are not in use.": "Inililista ng mga may-ari ang kanilang makina at kumikita habang hindi ito ginagamit.",
  "Ready to get started?": "Handa ka na bang magsimula?",
  "Join farmers and equipment owners already using Agrent.": "Sumama sa mga magsasaka at may-ari ng kagamitang gumagamit na ng Agrent.",
  "List Your Equipment": "Ilista ang Iyong Kagamitan",
  "Agricultural equipment rental marketplace": "Pamilihan ng pagrenta ng kagamitang pansakahan",
  // Loading
  "Loading...": "Naglo-load...", "Loading equipment...": "Naglo-load ng kagamitan...",
  // ---- Added: nav, about, dashboards, forms, renting process ----
  "About": "Tungkol Sa Amin", "Welcome back": "Maligayang pagbabalik", "Welcome back,": "Maligayang pagbabalik,", "Renter:": "Umaarkila:",
  "View earnings": "Tingnan ang kita", "View all": "Tingnan lahat", "See all": "Tingnan lahat", "View Details": "Tingnan ang Detalye",
  "You haven't listed any equipment yet.": "Wala ka pang inilistang kagamitan.",
  "You don't have any rental requests yet.": "Wala ka pang kahilingan sa renta.",
  "Recent Rental Requests": "Mga Kamakailang Kahilingan sa Renta", "Recent completed rentals": "Mga kamakailang natapos na renta",
  "Manage your equipment listings, rental requests, and earnings.": "Pamahalaan ang iyong mga listahan ng kagamitan, kahilingan sa renta, at kita.",
  "Completed Rentals": "Mga Natapos na Renta", "Completed Rental Value": "Halaga ng Natapos na Renta", "Completed rental value": "Halaga ng natapos na renta",
  "Total Requests": "Kabuuang Kahilingan", "Pending Requests": "Mga Naghihintay na Kahilingan", "Active Rentals": "Mga Aktibong Renta",
  "Rental Summary": "Buod ng Renta", "Available Equipment": "Magagamit na Kagamitan", "My Recent Rentals": "Aking mga Kamakailang Renta",
  "No available equipment at the moment.": "Walang magagamit na kagamitan sa ngayon.", "You haven't made any rental requests yet.": "Wala ka pang ginawang kahilingan sa renta.",
  "Find the right equipment for your farming needs.": "Hanapin ang tamang kagamitan para sa iyong pagsasaka.",
  "Search and find equipment": "Maghanap ng kagamitan", "Get AI suggestions": "Kumuha ng mungkahi ng AI", "Compare two equipment": "Paghambingin ang dalawang kagamitan",
  "Try AI Recommendation": "Subukan ang Rekomendasyon ng AI", "Compare": "Maghambing",
  "Equipment you saved for later.": "Mga kagamitang sinave mo para sa susunod.", "You have no favorites yet.": "Wala ka pang paborito.",
  "This month": "Ngayong buwan", "Last month": "Nakaraang buwan", "All time": "Sa kabuuan", "Last 6 months": "Nakaraang 6 na buwan", "End date": "Petsa ng pagtatapos", "Amount": "Halaga",
  "No completed rentals yet.": "Wala pang natapos na renta.", "Estimated value of your completed rentals.": "Tinatayang halaga ng iyong mga natapos na renta.",
  "Notifications": "Mga Abiso", "Notifications and account security.": "Mga abiso at seguridad ng account.",
  "New rental requests": "Mga bagong kahilingan sa renta", "Tell me when a farmer asks to rent.": "Abisuhan ako kapag may magsasakang nagpapa-renta.",
  "Messages": "Mga Mensahe", "Tell me when I get a message.": "Abisuhan ako kapag may mensahe.",
  "Earnings summary": "Buod ng kita", "Send me a monthly summary.": "Padalhan ako ng buwanang buod.",
  "Change Password": "Palitan ang Password", "Update Password": "I-update ang Password", "Current password": "Kasalukuyang password", "New password": "Bagong password", "Confirm new password": "Kumpirmahin ang bagong password",
  "My Information": "Aking Impormasyon", "Your information and account security.": "Iyong impormasyon at seguridad ng account.", "Full Name": "Buong Pangalan", "Email": "Email", "Phone": "Telepono", "Location": "Lokasyon",
  "Main crop": "Pangunahing pananim", "Rice": "Palay", "Corn": "Mais", "Vegetables": "Gulay", "Coconut": "Niyog", "Farm size (hectares)": "Laki ng sakahan (ektarya)",
  "Save Changes": "I-save ang mga Pagbabago", "Saved (demo only).": "Nai-save (demo lamang).", "Your changes were saved.": "Nai-save ang iyong mga pagbabago.",
  "Your personal and contact information.": "Iyong personal na impormasyon at contact.", "Loading your profile...": "Nilo-load ang iyong profile...", "Retrieving your account information.": "Kinukuha ang impormasyon ng iyong account.",
  "JPG, PNG or WebP. Max 2 MB.": "JPG, PNG o WebP. Hanggang 2 MB.", "Photo updated successfully.": "Matagumpay na na-update ang larawan.", "Profile saved successfully.": "Matagumpay na na-save ang profile.",
  "Full name is required.": "Kailangan ang buong pangalan.", "Only JPEG, PNG, and WebP images are allowed.": "JPEG, PNG at WebP lamang ang pinapayagan.", "Profile picture must be 2 MB or smaller.": "Hanggang 2 MB lamang ang larawan sa profile.",
  // Owner requests
  "Review requests from farmers for your equipment.": "Suriin ang mga kahilingan ng magsasaka para sa iyong kagamitan.", "Waiting for your answer": "Naghihintay ng iyong sagot",
  "No requests here.": "Walang kahilingan dito.", "Pickup:": "Pagkuha:", "Return:": "Pagbabalik:", "Duration:": "Tagal:", "Daily rate:": "Arawang rate:", "Estimated total:": "Tinatayang kabuuan:",
  "Farmer's note:": "Tala ng magsasaka:", "Farmer:": "Magsasaka:", "Agreement:": "Kasunduan:", "Reason": "Dahilan", "Reason:": "Dahilan:", "Reject": "Tanggihan", "Confirm": "Kumpirmahin", "Accepted:": "Tinanggap:", "Recorded": "Naitala",
  "Rejection reason:": "Dahilan ng pagtanggi:", "Enter the reason for rejection...": "Ilagay ang dahilan ng pagtanggi...", "Please provide a short rejection reason.": "Maglagay ng maikling dahilan ng pagtanggi.",
  "The reservation status has changed. Please refresh the page.": "Nagbago ang katayuan ng reserbasyon. Paki-refresh ang pahina.", "at": "ng", "day(s)": "araw", "Not specified": "Hindi tinukoy", "Not recorded": "Hindi naitala",
  "Cancel this rental request?": "Kanselahin ang kahilingang ito sa renta?", "Yes, cancel request": "Oo, kanselahin ang kahilingan",
  "This will cancel the pending request. You can submit a new request later if the equipment is still available.": "Makakansela ang naghihintay na kahilingan. Maaari kang magpadala ng bago mamaya kung magagamit pa ang kagamitan.",
  "awaiting approval": "naghihintay ng pag-apruba",
  // Owner equipment forms
  "Add New Equipment": "Magdagdag ng Bagong Kagamitan", "Edit Equipment": "I-edit ang Kagamitan", "Edit Listing": "I-edit ang Listahan", "Back to My Equipment": "Bumalik sa Aking Kagamitan",
  "Equipment Images *": "Mga Larawan ng Kagamitan *", "Select images of your equipment.": "Pumili ng mga larawan ng iyong kagamitan.",
  "At least 1 image is required. You can upload up to 5 JPEG or PNG images. Maximum file size: 5 MB each.": "Kailangan ng hindi bababa sa 1 larawan. Maaari kang mag-upload ng hanggang 5 JPEG o PNG. Hanggang 5 MB bawat isa.",
  "Primary image": "Pangunahing larawan", "Remove image": "Alisin ang larawan", "Keep image": "Panatilihin ang larawan", "Selected images (": "Mga napiling larawan (",
  "total images. JPEG or PNG, maximum 5 MB each.": "kabuuang larawan. JPEG o PNG, hanggang 5 MB bawat isa.", "Existing equipment": "Kasalukuyang kagamitan",
  "Equipment Information": "Impormasyon ng Kagamitan", "Fields marked with * are required.": "Kailangan ang mga field na may *.", "Update the details based on the administrator's feedback.": "I-update ang detalye ayon sa puna ng tagapangasiwa.",
  "Correct the issues identified by the administrator.": "Ayusin ang mga isyung itinuro ng tagapangasiwa.", "Rejection Reason": "Dahilan ng Pagtanggi",
  "Name *": "Pangalan *", "Category *": "Kategorya *", "Brand": "Brand", "Model": "Modelo", "Horsepower": "Horsepower", "Capacity": "Kapasidad", "Rental Price (₱ per day) *": "Presyo ng Renta (₱ kada araw) *",
  "Equipment Condition *": "Kondisyon ng Kagamitan *", "Supported Activities": "Mga Sinusuportahang Gawain", "Supported Crops": "Mga Sinusuportahang Pananim", "Location *": "Lokasyon *", "Description *": "Paglalarawan *",
  "Select category": "Pumili ng kategorya", "Select condition": "Pumili ng kondisyon", "Excellent": "Napakaganda", "Good": "Maganda", "Fair": "Katamtaman", "Poor": "Mahina",
  "Separate multiple activities with commas.": "Paghiwalayin ng kuwit ang maraming gawain.", "Separate multiple crops with commas.": "Paghiwalayin ng kuwit ang maraming pananim.",
  "Describe the equipment, its features, and its condition...": "Ilarawan ang kagamitan, mga tampok nito, at kondisyon...", "e.g. 2 tons": "hal. 2 tonelada", "e.g. Batangas City": "hal. Lungsod ng Batangas",
  "Land Preparation, Planting, Harvesting": "Paghahanda ng Lupa, Pagtatanim, Pag-aani", "Rice, Corn, Vegetables": "Palay, Mais, Gulay",
  "Equipment details saved successfully! Your listing is pending admin approval.": "Matagumpay na na-save ang detalye ng kagamitan! Naghihintay ng pag-apruba ng admin ang iyong listahan.",
  "Only JPEG and PNG images are allowed. Each image must be 5 MB or smaller.": "JPEG at PNG lamang ang pinapayagan. Hanggang 5 MB ang bawat larawan.",
  "Please upload at least one equipment image.": "Mag-upload ng kahit isang larawan ng kagamitan.", "Please keep or upload at least one equipment image.": "Panatilihin o mag-upload ng kahit isang larawan ng kagamitan.",
  "Please enter a valid rental price.": "Maglagay ng wastong presyo ng renta.", "Horsepower must be a non-negative whole number.": "Dapat buong bilang at hindi negatibo ang horsepower.",
  "Specifications": "Mga Detalye", "Description": "Paglalarawan", "None specified": "Walang tinukoy", "Category": "Kategorya", "Posted by:": "Inilista ni:",
  "← Back to equipment": "← Bumalik sa kagamitan",
  // Browse equipment
  "Filters": "Mga Filter", "Available only": "Magagamit lamang", "Search equipment...": "Maghanap ng kagamitan...", "Search equipment": "Maghanap ng kagamitan", "No equipment matches your filters.": "Walang kagamitang tumutugma sa iyong mga filter.",
  "Unable to load equipment. Please try again.": "Hindi na-load ang kagamitan. Subukan muli.", "Sort": "Ayusin", "Showing": "Ipinapakita", "Up to": "Hanggang", "per day": "kada araw", "or": "o",
  // Compare
  "Select two available listings to compare real rental details and get an AI explanation.": "Pumili ng dalawang magagamit na listahan para ihambing ang totoong detalye ng renta at makakuha ng paliwanag ng AI.",
  "Select equipment": "Pumili ng kagamitan", "Equipment 1": "Kagamitan 1", "Equipment 2": "Kagamitan 2", "Loading available equipment...": "Nilo-load ang magagamit na kagamitan...",
  "At least two available equipment listings are needed for comparison.": "Kailangan ng hindi bababa sa dalawang magagamit na listahan para sa paghahambing.",
  "Comparing...": "Naghahambing...", "Reset comparison": "I-reset ang paghahambing", "Comparison Result": "Resulta ng Paghahambing", "AI Comparison": "Paghahambing ng AI",
  "AI explanation is temporarily unavailable. The comparison table and key differences above are still based on AgRent equipment data.": "Pansamantalang hindi available ang paliwanag ng AI. Ang talahanayan at pangunahing pagkakaiba sa itaas ay batay pa rin sa datos ng kagamitan sa AgRent.",
  "Your comparison will appear here": "Lalabas dito ang iyong paghahambing", "Choose two listings and select Compare.": "Pumili ng dalawang listahan at pindutin ang Maghambing.",
  "Key Differences": "Mga Pangunahing Pagkakaiba", "Unique capabilities": "Mga natatanging kakayahan", "No unique crops or activities.": "Walang natatanging pananim o gawain.", "Generated using": "Ginawa gamit ang",
  "Lower rental price": "Mas mababang presyo ng renta", "Higher horsepower": "Mas mataas na horsepower", "Shared crops": "Parehong pananim", "Shared activities": "Parehong gawain", "Crop:": "Pananim:", "Activity:": "Gawain:",
  "Please select two equipment items.": "Pumili ng dalawang kagamitan.", "Please select two different equipment items.": "Pumili ng dalawang magkaibang kagamitan.",
  // Booking / renting process
  "Request to Rent": "Humiling na Umarkila", "Pickup date": "Petsa ng pagkuha", "Return date": "Petsa ng pagbabalik", "Pickup time": "Oras ng pagkuha", "Return time": "Oras ng pagbabalik",
  "Note to equipment owner (optional)": "Tala para sa may-ari ng kagamitan (opsyonal)", "Add any questions or details...": "Magdagdag ng mga tanong o detalye...", "Equipment:": "Kagamitan:", "Owner:": "May-ari:",
  "Payment: Cash paid directly to the equipment owner": "Bayad: Cash na direktang ibabayad sa may-ari ng kagamitan",
  "The equipment remains the owner's property and may not be sold, lent, transferred, or subleased.": "Nananatiling pag-aari ng may-ari ang kagamitan at hindi maaaring ibenta, ipahiram, ilipat, o i-sublease.",
  "Use the equipment only for the agreed purpose, follow operating and safety instructions, and do not modify or tamper with it.": "Gamitin ang kagamitan para lamang sa napagkasunduang layunin, sundin ang tagubilin sa pagpapatakbo at kaligtasan, at huwag itong baguhin o galawin.",
  "Take reasonable care and promptly report faults, accidents, loss, or damage.": "Pangalagaan ito nang nararapat at agad iulat ang sira, aksidente, pagkawala, o pinsala.",
  "Pre-existing defects and ordinary wear are not automatically chargeable. Responsibility for damage depends on evidence and its cause.": "Hindi awtomatikong sisingilin ang dati nang depekto at karaniwang pagkasira. Ang pananagutan sa pinsala ay nakabatay sa ebidensya at sanhi nito.",
  "Return the equipment at the agreed date and time. Extensions require the owner's prior approval.": "Ibalik ang kagamitan sa napagkasunduang petsa at oras. Kailangan ng paunang pahintulot ng may-ari para sa pagpapalawig.",
  "Any deposit or late fee must be separately disclosed and agreed before signing.": "Anumang deposito o multa sa pagkahuli ay dapat hiwalay na ipaalam at pagkasunduan bago pumirma.",
  "Both parties must meet in person, inspect the equipment, and sign the printed handover and return receipt.": "Dapat magkita nang personal ang magkabilang panig, suriin ang kagamitan, at pumirma sa nakaimprentang resibo ng turnover at pagbabalik.",
  "Payment is cash paid directly to the equipment owner. AgRent does not collect or verify payment.": "Ang bayad ay cash na direktang ibinibigay sa may-ari ng kagamitan. Hindi kumokolekta o nagbeberipika ng bayad ang AgRent.",
  "Changes to the signed agreement require a new version accepted by both parties.": "Ang pagbabago sa nilagdaang kasunduan ay nangangailangan ng bagong bersyong tinanggap ng magkabilang panig.",
  "I have read these terms and electronically sign this rental request. I understand the owner must countersign before the booking is approved.": "Nabasa ko ang mga tuntuning ito at elektronikong pinipirmahan ang kahilingang ito sa renta. Nauunawaan kong kailangang pumirma rin ang may-ari bago maaprubahan ang booking.",
  "ACTIVE REQUEST ALREADY EXISTS": "MAY AKTIBONG KAHILINGAN NA",
  "You already requested this equipment. Open My Rentals to check its status. You cannot submit another request for the same listing while this one is active.": "Humiling ka na para sa kagamitang ito. Buksan ang Aking mga Renta para makita ang katayuan. Hindi ka maaaring magpadala ng panibago para sa parehong listahan habang aktibo pa ito.",
  "You already have an active rental request for this equipment. Check My Rentals instead of submitting another request.": "May aktibo ka nang kahilingan para sa kagamitang ito. Tingnan ang Aking mga Renta sa halip na magpadala ng panibago.",
  "Rental request submitted successfully! You can track its status under My Rentals.": "Matagumpay na naipadala ang kahilingan! Masusubaybayan mo ang katayuan sa Aking mga Renta.",
  // Rental evidence / receipt
  "Current rental status": "Kasalukuyang katayuan ng renta", "Rental progress": "Pag-usad ng renta", "What happens next": "Ano ang susunod",
  "Meet in person, inspect the equipment, pay cash directly to the owner, and sign the handover section of the printed receipt. The person who records the handover automatically confirms their side; the other party confirms receipt.": "Magkita nang personal, suriin ang kagamitan, magbayad ng cash nang direkta sa may-ari, at pumirma sa bahagi ng turnover ng nakaimprentang resibo. Ang nagtala ng turnover ay awtomatikong kumukumpirma sa panig niya; ang kabilang panig ay kukumpirma ng pagtanggap.",
  "Meet on the agreed return date, inspect the equipment together, sign the return section, and record the return here. The person recording it automatically confirms their side.": "Magkita sa napagkasunduang petsa ng pagbabalik, suriin ang kagamitan nang magkasama, pumirma sa bahagi ng pagbabalik, at itala rito ang pagbabalik. Ang nagtala ay awtomatikong kumukumpirma sa panig niya.",
  "This rental is completed. Keep your signed paper receipt. Any unresolved damage report remains separate.": "Tapos na ang renta na ito. Itago ang iyong nilagdaang papel na resibo. Ang anumang hindi pa nareresolbang ulat ng pinsala ay hiwalay.",
  "Your request is waiting for the equipment owner. The printable receipt becomes available after approval.": "Naghihintay ang iyong kahilingan sa may-ari. Magagamit ang resibong maipiprint pagkatapos ng pag-apruba.",
  "This rental request was not approved.": "Hindi inaprubahan ang kahilingang ito sa renta.", "This rental request was cancelled.": "Kinansela ang kahilingang ito sa renta.",
  "Rental agreement and paper receipt": "Kasunduan sa renta at papel na resibo", "Check & Print Rental Receipt": "Suriin at I-print ang Resibo ng Renta",
  "Printing is unavailable. The owner must approve and sign the rental agreement first.": "Hindi available ang pag-print. Kailangang aprubahan at pirmahan muna ng may-ari ang kasunduan.", "Agreement record not available.": "Walang available na talaan ng kasunduan.",
  "If something goes wrong": "Kung may magkaproblema",
  "Contact the other rental party directly and refer to your finalized rental agreement and signed handover or return receipt. Keep your own records of messages, payment acknowledgements, and any relevant evidence. AgRent does not investigate incidents or decide who is responsible.": "Direktang kontakin ang kabilang panig at sumangguni sa pinal na kasunduan at nilagdaang resibo ng turnover o pagbabalik. Itago ang sarili mong tala ng mga mensahe, pagtanggap ng bayad, at anumang ebidensya. Hindi nag-iimbestiga ang AgRent ng mga insidente at hindi nagpapasya kung sino ang may pananagutan.",
  "If you cannot resolve the disagreement, consider seeking independent mediation or legal assistance.": "Kung hindi ninyo malutas ang hindi pagkakaunawaan, isaalang-alang ang independiyenteng pamamagitan o tulong-legal.",
  "Both parties have confirmed.": "Nakumpirma na ng magkabilang panig.", "Equipment Rental Agreement & Physical Receipt": "Kasunduan sa Pagrenta ng Kagamitan at Pisikal na Resibo", "Rental Agreement —": "Kasunduan sa Renta —",
  "Payment:": "Bayad:", "Cash paid directly by the farmer to the equipment owner. AgRent does not collect or verify payment. Both parties should keep their own payment acknowledgement.": "Cash na direktang ibinabayad ng magsasaka sa may-ari ng kagamitan. Hindi kumokolekta o nagbeberipika ng bayad ang AgRent. Dapat itago ng magkabilang panig ang sarili nilang patunay ng bayad.",
  "A. SIGNED HANDOVER RECEIPT": "A. NILAGDAANG RESIBO NG TURNOVER", "B. SIGNED RETURN RECEIPT": "B. NILAGDAANG RESIBO NG PAGBABALIK",
  "We met in person, inspected the equipment together, and recorded visible condition concerns and included accessories before handover.": "Nagkita kami nang personal, sinuri ang kagamitan nang magkasama, at itinala ang nakikitang isyu sa kondisyon at kasamang accessories bago ang turnover.",
  "We met in person, inspected the returned equipment together, and recorded visible condition concerns and included accessories.": "Nagkita kami nang personal, sinuri ang ibinalik na kagamitan nang magkasama, at itinala ang nakikitang isyu sa kondisyon at kasamang accessories.",
  "Condition / concerns / missing accessories: ____________________________________________": "Kondisyon / isyu / kulang na accessories: ____________________________________________",
  "Condition / existing concerns / accessories: ____________________________________________": "Kondisyon / kasalukuyang isyu / accessories: ____________________________________________",
  "Date: ____________________ Time: ____________________": "Petsa: ____________________ Oras: ____________________",
  "Equipment Owner Signature / Printed Name": "Pirma / Nakaimprentang Pangalan ng May-ari", "Farmer Signature / Printed Name": "Pirma / Nakaimprentang Pangalan ng Magsasaka", "(Farmer signature)": "(Pirma ng magsasaka)",
  "Both parties should sign the relevant section at the actual exchange and keep a copy. Do not sign the return section in advance. This receipt records party observations and acknowledgements; it does not waive rights concerning hidden defects or unresolved disputes. AgRent does not witness or independently verify the physical exchange.": "Dapat pumirma ang magkabilang panig sa kaukulang bahagi sa mismong palitan at magtabi ng kopya. Huwag pirmahan nang maaga ang bahagi ng pagbabalik. Itinatala ng resibong ito ang obserbasyon at pagkilala ng mga panig; hindi nito isinusuko ang karapatan hinggil sa nakatagong depekto o hindi pa nareresolbang alitan. Hindi sinasaksihan o beneberipika ng AgRent ang aktwal na palitan.",
  // Auth pages
  "Create an Account": "Gumawa ng Account", "Join AgRent today": "Sumali sa AgRent ngayon", "I am a": "Ako ay isang", "I want to rent equipment": "Gusto kong umarkila ng kagamitan", "I want to list equipment": "Gusto kong maglista ng kagamitan",
  "Contact Number": "Contact Number", "Password": "Password", "At least 8 characters": "Hindi bababa sa 8 karakter", "Enter your password": "Ilagay ang iyong password", "Log in": "Mag-log in", "Log in to your account": "Mag-log in sa iyong account",
  "Already have an account?": "May account ka na?", "Don’t have an account?": "Wala ka pang account?", "Sign up": "Mag-sign up", "Forgot password?": "Nakalimutan ang password?",
  "Continue with Google": "Magpatuloy gamit ang Google", "Forgot your password?": "Nakalimutan ang password?", "Type your email and we will send you a link to make a new one.": "I-type ang iyong email at padadalhan ka namin ng link para gumawa ng bago.",
  "Check your email for the link.": "Tingnan ang iyong email para sa link.", "Send Link": "Ipadala ang Link", "Back to Log In": "Bumalik sa Pag-log In",
  "Security verification is not configured. Please contact support.": "Hindi pa naka-set up ang security verification. Makipag-ugnayan sa support.", "Security verification is not configured.": "Hindi pa naka-set up ang security verification.",
  "Security verification failed. Please try again.": "Nabigo ang security verification. Subukan muli.", "Please complete the security verification.": "Kumpletuhin ang security verification.",
  "Enter your email and password.": "Ilagay ang iyong email at password.", "Too many login attempts. Please wait before trying again.": "Masyadong maraming pagsubok sa pag-log in. Maghintay bago subukan muli.",
  "Invalid email or password.": "Maling email o password.", "Unable to load your account profile.": "Hindi na-load ang profile ng iyong account.", "Your account is currently unavailable.": "Kasalukuyang hindi available ang iyong account.",
  "Invalid account role.": "Hindi wastong uri ng account.", "Something went wrong. Please try again.": "May nagkamali. Subukan muli.", "Please fill in all required fields.": "Punan ang lahat ng kailangang field.",
  "Please enter a valid email address.": "Maglagay ng wastong email address.", "Password must be at least 8 characters.": "Hindi bababa sa 8 karakter ang password.", "Please select a valid account type.": "Pumili ng wastong uri ng account.",
  "Too many attempts. Please wait a few minutes before trying again.": "Masyadong maraming pagsubok. Maghintay ng ilang minuto bago subukan muli.", "Security verification failed. Please complete the verification again.": "Nabigo ang security verification. Kumpletuhin itong muli.",
  "Unable to create an account. Please try again.": "Hindi nagawa ang account. Subukan muli.", "Choose your dashboard to continue.": "Piliin ang iyong dashboard para magpatuloy.", "How will you use AgRent today?": "Paano mo gagamitin ang AgRent ngayon?", "AgRent © 2026": "AgRent © 2026",
  "Loading your profile": "Nilo-load ang iyong profile", "Image": "Larawan",
  // Misc / accessibility
  "Close menu": "Isara ang menu", "Toggle menu": "Buksan/isara ang menu", "View full-size image": "Tingnan ang buong larawan", "Close image viewer": "Isara ang tagatingin ng larawan", "Previous image": "Nakaraang larawan", "Next image": "Susunod na larawan",
  "Unable to load your rentals.": "Hindi na-load ang iyong mga renta.", "Equipment Owner Dashboard": "Dashboard ng May-ari", "Equipment image": "Larawan ng kagamitan",
  // ---- Added (2): actions, statuses, runtime messages ----
  "Active Request Exists": "May Aktibong Kahilingan Na", "Add Photo": "Magdagdag ng Larawan", "Change Photo": "Palitan ang Larawan", "Uploading...": "Ina-upload...", "Remove": "Alisin",
  "After meeting in person, inspecting the equipment, and signing Section A of the printed receipt, either party can record that the signed handover receipt is complete. This confirms the recording party's side.": "Pagkatapos magkita nang personal, suriin ang kagamitan, at pumirma sa Seksyon A ng nakaimprentang resibo, maaaring itala ng alinmang panig na kumpleto na ang nilagdaang resibo ng turnover. Kinukumpirma nito ang panig ng nagtala.",
  "After meeting in person, inspecting the returned equipment, and signing Section B of the printed receipt, either party can record that the signed return receipt is complete. This confirms the recording party's side.": "Pagkatapos magkita nang personal, suriin ang ibinalik na kagamitan, at pumirma sa Seksyon B ng nakaimprentang resibo, maaaring itala ng alinmang panig na kumpleto na ang nilagdaang resibo ng pagbabalik. Kinukumpirma nito ang panig ng nagtala.",
  "Awaiting countersignature": "Naghihintay ng kontra-pirma", "Checking existing requests...": "Sinusuri ang mga kasalukuyang kahilingan...", "Complete Rental": "Tapusin ang Renta", "Complete rental": "Tapusin ang renta", "Start Rental": "Simulan ang Renta", "Start rental": "Simulan ang renta",
  "Confirm Signed Handover Receipt": "Kumpirmahin ang Nilagdaang Resibo ng Turnover", "Confirm Signed Return Receipt": "Kumpirmahin ang Nilagdaang Resibo ng Pagbabalik", "Confirm signed receipt": "Kumpirmahin ang nilagdaang resibo", "Yes, confirm": "Oo, kumpirmahin",
  "Confirm only if you personally took part in this physical exchange and signed the paper receipt.": "Kumpirmahin lamang kung personal kang lumahok sa palitang ito at pumirma sa papel na resibo.",
  "Create Account": "Gumawa ng Account", "Creating account…": "Ginagawa ang account…", "Logging in…": "Nagla-log in…", "Hide password": "Itago ang password", "Show password": "Ipakita ang password",
  "If registration was successful, please check your email for a confirmation link.": "Kung matagumpay ang pagrehistro, tingnan ang iyong email para sa link ng kumpirmasyon.",
  "Handover confirmed": "Nakumpirma ang turnover", "Owner approved": "Inaprubahan ng may-ari", "Rental ongoing": "Ginagamit ang renta", "Request submitted": "Naipadala ang kahilingan", "Return confirmed": "Nakumpirma ang pagbabalik",
  "Signed handover receipt": "Nilagdaang resibo ng turnover", "Signed return receipt": "Nilagdaang resibo ng pagbabalik",
  "Loading categories...": "Nilo-load ang mga kategorya...", "Location unavailable": "Walang lokasyon", "Date unavailable": "Walang petsa", "Location:": "Lokasyon:", "No description provided.": "Walang ibinigay na paglalarawan.", "No reason provided.": "Walang ibinigay na dahilan.",
  "Please wait...": "Sandali lang...", "Saving...": "Sine-save...", "Save Equipment": "I-save ang Kagamitan", "Resubmit for Approval": "Isumite Muli para sa Pag-apruba", "Resubmitting...": "Isinusumite muli...", "Submitting...": "Isinusumite...", "Submit Rental Request": "Isumite ang Kahilingan sa Renta",
  "Sign & Approve": "Pirmahan at Aprubahan", "Reject request": "Tanggihan ang kahilingan", "Reject rental request?": "Tanggihan ang kahilingan sa renta?", "Start this rental?": "Simulan ang renta na ito?", "Complete this rental?": "Tapusin ang renta na ito?",
  "Waiting for Both Handover Confirmations": "Naghihintay ng Kumpirmasyon ng Turnover mula sa Dalawa", "Waiting for Both Return Confirmations": "Naghihintay ng Kumpirmasyon ng Pagbabalik mula sa Dalawa",
  "Confirm that both parties have acknowledged the physical handover and signed the paper receipt.": "Kumpirmahin na kinilala ng magkabilang panig ang pisikal na turnover at pumirma sa papel na resibo.",
  "Confirm that both parties have acknowledged the physical return and signed the return section of the paper receipt.": "Kumpirmahin na kinilala ng magkabilang panig ang pisikal na pagbabalik at pumirma sa bahagi ng pagbabalik ng papel na resibo.",
  "Give the farmer a short reason so they understand why the request was not approved.": "Magbigay sa magsasaka ng maikling dahilan para maunawaan niya kung bakit hindi inaprubahan ang kahilingan.",
  "The owner can now move the rental to the next stage.": "Maaari nang ilipat ng may-ari ang renta sa susunod na yugto.", "You can now move the rental to the next stage.": "Maaari mo nang ilipat ang renta sa susunod na yugto.",
  "RENTAL REQUEST SUBMITTED": "NAIPADALA ANG KAHILINGAN SA RENTA", "REQUEST ALREADY EXISTS": "MAY KAHILINGAN NA", "UNABLE TO SUBMIT REQUEST": "HINDI MAIPADALA ANG KAHILINGAN", "RENTAL REQUEST APPROVED": "INAPRUBAHAN ANG KAHILINGAN SA RENTA",
  "RENTAL IN PROGRESS": "ISINASAGAWA ANG RENTA", "RENTAL COMPLETED": "TAPOS NA ANG RENTA", "RENTAL REQUEST REJECTED": "HINDI INAPRUBAHAN ANG KAHILINGAN", "RENTAL REQUEST CANCELLED": "KINANSELA ANG KAHILINGAN SA RENTA",
  "Request already exists": "May kahilingan na", "Agreement required": "Kailangan ang kasunduan", "Check your dates and times": "Suriin ang iyong mga petsa at oras", "Check your return time": "Suriin ang oras ng pagbabalik", "Please log in first": "Mag-log in muna", "Could not submit your request": "Hindi naipadala ang iyong kahilingan",
  "Check My Rentals for your existing request.": "Tingnan ang Aking mga Renta para sa iyong kasalukuyang kahilingan.", "Please log in before requesting a rental.": "Mag-log in bago humiling ng renta.",
  "Please provide valid rental dates and times.": "Maglagay ng wastong petsa at oras ng renta.", "Return time must be later than pickup time.": "Dapat mas huli ang oras ng pagbabalik kaysa sa oras ng pagkuha.", "You must accept the rental agreement.": "Kailangan mong tanggapin ang kasunduan sa renta.",
  "Could not submit your request. The equipment may no longer be available. Please try again.": "Hindi naipadala ang kahilingan. Maaaring hindi na magagamit ang kagamitan. Subukan muli.", "The equipment may no longer be available. Please try again.": "Maaaring hindi na magagamit ang kagamitan. Subukan muli.",
  "You already have an active rental request for this equipment. Check My Rentals instead.": "May aktibo ka nang kahilingan para sa kagamitang ito. Tingnan na lang ang Aking mga Renta.",
  "Could not load the latest rental agreement. Please try again.": "Hindi na-load ang pinakabagong kasunduan sa renta. Subukan muli.", "Could not record this exchange.": "Hindi naitala ang palitang ito.", "Please sign in again.": "Mag-sign in muli.",
  "The exchange was recorded, but your confirmation could not be saved. Please use Confirm below.": "Naitala ang palitan, ngunit hindi na-save ang iyong kumpirmasyon. Gamitin ang Kumpirmahin sa ibaba.", "Your confirmation was recorded.": "Naitala ang iyong kumpirmasyon.",
  "The receipt becomes available after the owner approves and signs the agreement.": "Magagamit ang resibo pagkatapos aprubahan at pirmahan ng may-ari ang kasunduan.",
  "Unknown Owner": "Hindi Kilalang May-ari", "Unknown": "Hindi alam", "Uncategorized": "Walang kategorya", "Pricing Unit": "Yunit ng Presyo", "Brand / model": "Brand / modelo", "Rental price": "Presyo ng renta", "Supported activities": "Mga sinusuportahang gawain", "Supported crops": "Mga sinusuportahang pananim",
  "Same category": "Parehong kategorya", "Different categories": "Magkaibang kategorya", "Same location": "Parehong lokasyon", "Different locations": "Magkaibang lokasyon", "Same horsepower": "Parehong horsepower", "Same rental price": "Parehong presyo ng renta", "Not enough horsepower data": "Kulang ang datos ng horsepower",
  "Different pricing units — prices cannot be directly compared": "Magkaibang yunit ng presyo — hindi direktang maihahambing ang presyo", "Unable to compare equipment.": "Hindi naihambing ang kagamitan.", "Unable to load available equipment.": "Hindi na-load ang magagamit na kagamitan.",
  "New password needs at least 8 characters.": "Kailangan ng hindi bababa sa 8 karakter ang bagong password.", "Password updated (demo only).": "Na-update ang password (demo lamang).", "The new passwords do not match.": "Hindi magkapareho ang mga bagong password.",
  "Unable to load equipment images.": "Hindi na-load ang mga larawan ng kagamitan.", "Unable to load equipment categories.": "Hindi na-load ang mga kategorya ng kagamitan.", "Something went wrong while saving equipment.": "May nagkamali habang sine-save ang kagamitan.", "Something went wrong while updating equipment.": "May nagkamali habang ina-update ang kagamitan.",
  "You must be logged in to add equipment.": "Kailangan mong naka-log in para magdagdag ng kagamitan.", "You must be logged in to edit equipment.": "Kailangan mong naka-log in para mag-edit ng kagamitan.", "Your equipment was saved, but an image could not be uploaded.": "Na-save ang kagamitan, ngunit hindi ma-upload ang isang larawan.",
  "This listing is no longer available for editing. Please refresh the page.": "Hindi na maaaring i-edit ang listahang ito. Paki-refresh ang pahina.", "Your listing was resubmitted, but some new images could not be saved. Please contact an administrator.": "Naisumite muli ang listahan, ngunit may mga bagong larawang hindi na-save. Makipag-ugnayan sa tagapangasiwa.",
  "Unable to update profile.": "Hindi ma-update ang profile.", "Unable to upload profile picture.": "Hindi ma-upload ang larawan sa profile.", "Your session could not be verified. Please sign in again.": "Hindi ma-verify ang iyong session. Mag-sign in muli.",
  "In use now": "Ginagamit ngayon", "Not approved": "Hindi inaprubahan", "Under repair": "Kinukumpuni", "Finished": "Tapos na", "Image upload failed.": "Nabigo ang pag-upload ng larawan.",
  "Please wait": "Sandali lang",
  // About page
  "About AgRent": "Tungkol sa AgRent", "Helping Filipino farmers get the machines they need.": "Tinutulungan ang mga magsasakang Pilipino na makuha ang makinang kailangan nila.",
  "AgRent is an online marketplace where farmers can rent tractors, harvesters and other farm machines from equipment owners nearby, without having to buy expensive equipment.": "Ang AgRent ay online na pamilihan kung saan maaaring umarkila ang mga magsasaka ng traktora, harvester at iba pang makinang pansakahan mula sa mga may-ari sa malapit, nang hindi bumibili ng mamahaling kagamitan.",
  "Our mission": "Aming misyon", "Make farm machinery affordable and easy to reach for every farmer, and give equipment owners a fair way to earn from machines that would otherwise sit idle.": "Gawing abot-kaya at madaling maabot ng bawat magsasaka ang makinaryang pansakahan, at bigyan ang mga may-ari ng patas na paraan para kumita mula sa makinang hindi nagagamit.",
  "For farmers": "Para sa mga magsasaka", "Browse listings, compare prices and send a rental request in minutes. Pay cash directly to the owner.": "Tingnan ang mga listahan, ihambing ang presyo at magpadala ng kahilingan sa renta sa loob ng ilang minuto. Magbayad ng cash nang direkta sa may-ari.",
  "For equipment owners": "Para sa mga may-ari ng kagamitan", "List your machines, review requests and track your earnings from one simple dashboard.": "Ilista ang iyong mga makina, suriin ang mga kahilingan at subaybayan ang iyong kita sa isang simpleng dashboard.",
  "How renting works": "Paano ang pagrenta", "Browse and choose": "Maghanap at pumili", "Pick the equipment you need and the dates you want it.": "Piliin ang kagamitang kailangan mo at ang mga petsang nais mo.",
  "Owner reviews": "Susuriin ng may-ari", "The owner approves or rejects your request and signs the rental agreement.": "Aaprubahan o tatanggihan ng may-ari ang iyong kahilingan at pipirmahan ang kasunduan sa renta.",
  "Meet and inspect": "Magkita at suriin", "Meet in person, inspect the equipment, pay cash and sign the printed receipt.": "Magkita nang personal, suriin ang kagamitan, magbayad ng cash at pirmahan ang nakaimprentang resibo.",
  "Use and return": "Gamitin at ibalik", "Use the equipment, then return it on the agreed date and sign the return receipt.": "Gamitin ang kagamitan, saka ibalik sa napagkasunduang petsa at pirmahan ang resibo ng pagbabalik.",
  "Get in touch": "Makipag-ugnayan", "Questions? Create an account and message us through your dashboard.": "May tanong? Gumawa ng account at makipag-ugnayan sa amin sa iyong dashboard.",
  "Trusted by local farmers": "Pinagkakatiwalaan ng mga lokal na magsasaka", "Simple, fair and local": "Simple, patas at lokal", "Cash payment": "Bayad na cash", "Pay the owner directly. No online fees.": "Magbayad nang direkta sa may-ari. Walang bayarin online.",
  "Equipment Types": "Mga Uri ng Kagamitan", "Planters": "Mga Planter", "Tractors, harvesters, sprayers and more": "Traktora, harvester, sprayer at iba pa", "Rent equipment": "Umarkila ng kagamitan", "Quick links": "Mabilisang link",
  "Verified by admins": "Beripikado ng mga admin", "Every listing is checked before it appears.": "Sinusuri ang bawat listahan bago ito lumabas.",
};

type Ctx = { lang: Lang; setLang: (l: Lang) => void; t: (s: string) => string };
const LangContext = createContext<Ctx>({ lang: "en", setLang: () => {}, t: (s) => s });

/* The chosen language is kept in localStorage and read with useSyncExternalStore,
   so the server render and the first client render both start in English (no hydration mismatch). */
const KEY = "agrent-lang";
const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
};
const getSnapshot = (): Lang => {
  try { return localStorage.getItem(KEY) === "fil" ? "fil" : "en"; } catch { return "en"; }
};
const getServerSnapshot = (): Lang => "en";

export function LanguageProvider({ children }: { children: ReactNode }) {
  const lang = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  useEffect(() => { document.documentElement.lang = lang; }, [lang]);

  const setLang = (l: Lang) => {
    try { localStorage.setItem(KEY, l); } catch {}
    listeners.forEach((cb) => cb());
  };
  const t = (s: string) => (lang === "fil" ? fil[s] ?? fil[s.charAt(0).toUpperCase() + s.slice(1)] ?? s : s);

  return <LangContext.Provider value={{ lang, setLang, t }}>{children}</LangContext.Provider>;
}

export const useLang = () => useContext(LangContext);

/* Use inside server components: <T k="My Rentals" /> */
export function T({ k }: { k: string }) {
  const { t } = useLang();
  return <>{t(k)}</>;
}
