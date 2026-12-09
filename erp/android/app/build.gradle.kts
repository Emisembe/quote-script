import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// Signing: keystore.properties next to this project (never in git), or the AK_* environment variables (GitHub Actions secrets).
val keyProps = Properties().apply {
    val f = rootProject.file("keystore.properties")
    if (f.exists()) f.inputStream().use { load(it) }
}
fun key(name: String, env: String): String? = keyProps.getProperty(name) ?: System.getenv(env)

android {
    namespace = "de.afrokauf.shopmanager"
    compileSdk = 35

    defaultConfig {
        applicationId = "de.afrokauf.shopmanager"
        minSdk = 24
        targetSdk = 35
        versionCode = 2
        versionName = "1.1"
    }

    signingConfigs {
        create("release") {
            val store = key("storeFile", "AK_KEYSTORE_FILE")
            if (store != null) {
                storeFile = rootProject.file(store)
                storePassword = key("storePassword", "AK_KEYSTORE_PASSWORD")
                keyAlias = key("keyAlias", "AK_KEY_ALIAS")
                keyPassword = key("keyPassword", "AK_KEY_PASSWORD")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            if (key("storeFile", "AK_KEYSTORE_FILE") != null) signingConfig = signingConfigs.getByName("release")
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
}

dependencies {
    implementation("androidx.activity:activity-ktx:1.9.3")
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.webkit:webkit:1.12.1")
    // play-services pulls an old fragment library; the activity-result callbacks need 1.3+
    implementation("androidx.fragment:fragment-ktx:1.8.5")
    // Google code scanner: the phone's own fast barcode scanner, no camera permission needed
    implementation("com.google.android.gms:play-services-code-scanner:16.1.0")
}
