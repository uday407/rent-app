package com.rentapp.config;

import com.rentapp.entity.*;
import com.rentapp.repository.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Component
@Profile("!test")
@RequiredArgsConstructor
@Slf4j
public class DataInitializer implements CommandLineRunner {

    private final UserRepository userRepository;
    private final UserPreferenceRepository preferenceRepository;
    private final PropertyRepository propertyRepository;
    private final RoomRepository roomRepository;
    private final BedRepository bedRepository;
    private final PasswordEncoder passwordEncoder;

    @Value("${app.seed-demo-data:false}")
    private boolean seedDemoData;

    @Value("${app.bootstrap.admin-email:admin@rentapp.com}")
    private String bootstrapAdminEmail;

    @Value("${app.bootstrap.admin-password:}")
    private String bootstrapAdminPassword;

    @Override
    @Transactional
    public void run(String... args) {
        if (!seedDemoData) {
            bootstrapAdminOnlyIfConfigured();
            return;
        }

        if (userRepository.count() > 0) {
            return;
        }

        log.info("SEED_DEMO_DATA=true: seeding initial dataset for Roommate Match Platform...");

        User admin = userRepository.save(User.builder()
                .fullName("Platform Admin")
                .email("admin@rentapp.com")
                .password(passwordEncoder.encode("admin123"))
                .phone("+91 9000000001")
                .role(User.Role.ADMIN)
                .status(User.UserStatus.ACTIVE)
                .build());

        User landlord = userRepository.save(User.builder()
                .fullName("Srinivas Rao (Owner)")
                .email("landlord@rentapp.com")
                .password(passwordEncoder.encode("test123"))
                .phone("+91 9848011223")
                .role(User.Role.LANDLORD)
                .status(User.UserStatus.ACTIVE)
                .build());

        User agent = userRepository.save(User.builder()
                .fullName("Karthik Reddy (Verifier)")
                .email("agent@rentapp.com")
                .password(passwordEncoder.encode("test123"))
                .phone("+91 9848044556")
                .role(User.Role.FIELD_AGENT)
                .status(User.UserStatus.ACTIVE)
                .build());

        User tenant1 = userRepository.save(User.builder()
                .fullName("Ananya Sharma")
                .email("tenant@rentapp.com")
                .password(passwordEncoder.encode("test123"))
                .phone("+91 9123456780")
                .role(User.Role.TENANT)
                .occupationType(User.OccupationType.WORKING_PROFESSIONAL)
                .preferredLocation("Hafeezpet")
                .bio("Software engineer working in HITEC City, prefers quiet and clean flat.")
                .status(User.UserStatus.ACTIVE)
                .build());

        User tenant2 = userRepository.save(User.builder()
                .fullName("Rahul Verma")
                .email("rahul@rentapp.com")
                .password(passwordEncoder.encode("test123"))
                .phone("+91 9123456781")
                .role(User.Role.TENANT)
                .occupationType(User.OccupationType.WORKING_PROFESSIONAL)
                .preferredLocation("Hafeezpet")
                .bio("Product analyst, day shift 9-6, vegetarian, non-smoker.")
                .status(User.UserStatus.ACTIVE)
                .build());

        User tenant3 = userRepository.save(User.builder()
                .fullName("Sai Kiran")
                .email("kiran@rentapp.com")
                .password(passwordEncoder.encode("test123"))
                .phone("+91 9123456782")
                .role(User.Role.TENANT)
                .occupationType(User.OccupationType.STUDENT)
                .preferredLocation("Miyapur")
                .bio("M.Tech student looking for affordable shared room near metro.")
                .status(User.UserStatus.ACTIVE)
                .build());

        preferenceRepository.save(UserPreference.builder()
                .user(tenant1)
                .budgetMin(new BigDecimal("7000"))
                .budgetMax(new BigDecimal("10000"))
                .preferredCity("Hyderabad")
                .preferredArea("Hafeezpet")
                .occupationType(User.OccupationType.WORKING_PROFESSIONAL)
                .workTiming("9 AM - 6 PM")
                .foodPreference(UserPreference.FoodPreference.VEG)
                .sleepSchedule(UserPreference.SleepSchedule.EARLY_RISER)
                .workFromHome(false)
                .smoker(false)
                .cleanlinessLevel(UserPreference.CleanlinessLevel.VERY_CLEAN)
                .otherPreferences("Prefer metro connectivity & quiet nights")
                .build());

        preferenceRepository.save(UserPreference.builder()
                .user(tenant2)
                .budgetMin(new BigDecimal("7500"))
                .budgetMax(new BigDecimal("9500"))
                .preferredCity("Hyderabad")
                .preferredArea("Hafeezpet")
                .occupationType(User.OccupationType.WORKING_PROFESSIONAL)
                .workTiming("9 AM - 6 PM")
                .foodPreference(UserPreference.FoodPreference.VEG)
                .sleepSchedule(UserPreference.SleepSchedule.EARLY_RISER)
                .workFromHome(false)
                .smoker(false)
                .cleanlinessLevel(UserPreference.CleanlinessLevel.VERY_CLEAN)
                .otherPreferences("Day shift IT professional")
                .build());

        preferenceRepository.save(UserPreference.builder()
                .user(tenant3)
                .budgetMin(new BigDecimal("5500"))
                .budgetMax(new BigDecimal("8000"))
                .preferredCity("Hyderabad")
                .preferredArea("Miyapur")
                .occupationType(User.OccupationType.STUDENT)
                .workTiming("Flexible")
                .foodPreference(UserPreference.FoodPreference.NON_VEG)
                .sleepSchedule(UserPreference.SleepSchedule.NIGHT_OWL)
                .workFromHome(true)
                .smoker(false)
                .cleanlinessLevel(UserPreference.CleanlinessLevel.MODERATE)
                .otherPreferences("Quiet study corner needed")
                .build());

        Property prop1 = propertyRepository.save(Property.builder()
                .landlord(landlord)
                .agent(agent)
                .name("Serenity Co-Living 3BHK")
                .addressLine("Plot 42, Aditya Nagar, Near Metro Pillar 610")
                .city("Hyderabad")
                .area("Hafeezpet")
                .pincode("500049")
                .landmark("Hafeezpet MMTS & Metro")
                .propertyType(Property.PropertyType.SHARED_FLAT)
                .furnishing(Property.FurnishingType.FULLY_FURNISHED)
                .status(Property.PropertyStatus.APPROVED)
                .description("Spacious 3BHK fully furnished flat ideal for IT professionals. High-speed fiber WiFi, modular kitchen, washing machine, 24/7 power backup.")
                .amenities("WiFi, AC, Washing Machine, Modular Kitchen, Power Backup, CCTV, Covered Parking")
                .houseRules("No smoking indoors; Quiet hours after 11 PM; Visitors allowed till 9 PM")
                .verificationNotes("Address:OK | Amenities:OK | Rooms:OK | Verified physically by Field Agent Karthik")
                .verifiedAt(LocalDateTime.now())
                .build());

        Room r101 = roomRepository.save(Room.builder()
                .property(prop1).roomNumber("101").totalBeds(2)
                .roomType(Room.RoomType.SHARED).amenities("AC, Attached Balcony, Wardrobe")
                .description("Twin sharing master bedroom").build());

        Room r102 = roomRepository.save(Room.builder()
                .property(prop1).roomNumber("102").totalBeds(2)
                .roomType(Room.RoomType.SHARED).amenities("Study Desk, Wardrobe, Balcony")
                .description("Twin sharing sunlit room").build());

        Room r103 = roomRepository.save(Room.builder()
                .property(prop1).roomNumber("103").totalBeds(1)
                .roomType(Room.RoomType.SINGLE).amenities("AC, Attached Bath, Desk")
                .description("Private single room").build());

        bedRepository.save(Bed.builder().room(r101).bedNumber("B-101-A")
                .monthlyRent(new BigDecimal("8500")).depositAmount(new BigDecimal("17000"))
                .status(Bed.BedStatus.AVAILABLE).description("Window-side bed with wardrobe").build());
        bedRepository.save(Bed.builder().room(r101).bedNumber("B-101-B")
                .monthlyRent(new BigDecimal("8500")).depositAmount(new BigDecimal("17000"))
                .status(Bed.BedStatus.OCCUPIED).currentTenant(tenant2).description("Door-side bed").build());
        bedRepository.save(Bed.builder().room(r102).bedNumber("B-102-A")
                .monthlyRent(new BigDecimal("7800")).depositAmount(new BigDecimal("15000"))
                .status(Bed.BedStatus.AVAILABLE).description("Includes ergonomic desk").build());
        bedRepository.save(Bed.builder().room(r102).bedNumber("B-102-B")
                .monthlyRent(new BigDecimal("7800")).depositAmount(new BigDecimal("15000"))
                .status(Bed.BedStatus.AVAILABLE).description("Balcony access bed").build());
        bedRepository.save(Bed.builder().room(r103).bedNumber("B-103-S")
                .monthlyRent(new BigDecimal("12500")).depositAmount(new BigDecimal("25000"))
                .status(Bed.BedStatus.AVAILABLE).description("Private room bed").build());

        Property prop2 = propertyRepository.save(Property.builder()
                .landlord(landlord)
                .agent(agent)
                .name("Metro View Student & Tech Hub")
                .addressLine("Road No 4, Mathrusri Nagar")
                .city("Hyderabad")
                .area("Miyapur")
                .pincode("500049")
                .landmark("Miyapur Metro Station (400m)")
                .propertyType(Property.PropertyType.CO_LIVING)
                .furnishing(Property.FurnishingType.SEMI_FURNISHED)
                .status(Property.PropertyStatus.APPROVED)
                .description("Clean shared living near Miyapur metro, study-friendly environment with RO water and high-speed internet.")
                .amenities("WiFi, RO Water, CCTV, Two-Wheeler Parking, Laundry")
                .houseRules("No smoking; Maintain common area cleanliness")
                .verificationNotes("Address:OK | Amenities:OK | Rooms:OK | Verified by Field Agent Karthik")
                .verifiedAt(LocalDateTime.now())
                .build());

        Room r201 = roomRepository.save(Room.builder()
                .property(prop2).roomNumber("201").totalBeds(2)
                .roomType(Room.RoomType.SHARED).amenities("Ceiling Fan, Wardrobe, Study Table")
                .description("2-sharing ventilated room").build());

        bedRepository.save(Bed.builder().room(r201).bedNumber("B-201-A")
                .monthlyRent(new BigDecimal("6500")).depositAmount(new BigDecimal("10000"))
                .status(Bed.BedStatus.AVAILABLE).description("Standard single cot + mattress").build());
        bedRepository.save(Bed.builder().room(r201).bedNumber("B-201-B")
                .monthlyRent(new BigDecimal("6500")).depositAmount(new BigDecimal("10000"))
                .status(Bed.BedStatus.AVAILABLE).description("Standard single cot + study lamp").build());

        Property prop3 = propertyRepository.save(Property.builder()
                .landlord(landlord)
                .name("Cyber Towers Executive Residency")
                .addressLine("18-B, Patrika Nagar")
                .city("Hyderabad")
                .area("Madhapur")
                .pincode("500081")
                .landmark("HITEC City Metro")
                .propertyType(Property.PropertyType.SHARED_FLAT)
                .furnishing(Property.FurnishingType.FULLY_FURNISHED)
                .status(Property.PropertyStatus.PENDING_VERIFICATION)
                .description("Newly listed 2BHK near Cyber Towers awaiting field verification.")
                .amenities("WiFi, AC, Gym Access, Refrigerator")
                .houseRules("Working professionals preferred")
                .build());

        Room r301 = roomRepository.save(Room.builder()
                .property(prop3).roomNumber("301").totalBeds(2)
                .roomType(Room.RoomType.SHARED).amenities("AC, Balcony")
                .description("Master bedroom").build());

        bedRepository.save(Bed.builder().room(r301).bedNumber("B-301-A")
                .monthlyRent(new BigDecimal("9500")).depositAmount(new BigDecimal("19000"))
                .status(Bed.BedStatus.AVAILABLE).description("Executive bed").build());

        log.info("Demo seed complete! Users: admin@rentapp.com, landlord@rentapp.com, agent@rentapp.com, tenant@rentapp.com");
    }

    private void bootstrapAdminOnlyIfConfigured() {
        boolean hasAdmin = userRepository.findAll().stream().anyMatch(u -> u.getRole() == User.Role.ADMIN);
        if (hasAdmin) {
            return;
        }
        if (bootstrapAdminPassword == null || bootstrapAdminPassword.isBlank()) {
            log.info("No ADMIN user found. Set ADMIN_EMAIL and ADMIN_PASSWORD environment variables to bootstrap the initial Admin account.");
            return;
        }
        userRepository.save(User.builder()
                .fullName("Platform Admin")
                .email(bootstrapAdminEmail.trim().toLowerCase())
                .password(passwordEncoder.encode(bootstrapAdminPassword))
                .role(User.Role.ADMIN)
                .status(User.UserStatus.ACTIVE)
                .profileCompleted(true)
                .build());
        log.info("Bootstrapped initial production ADMIN account: {}", bootstrapAdminEmail.trim().toLowerCase());
    }
}
