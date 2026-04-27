from rest_framework import serializers
from django.contrib.auth.password_validation import validate_password
from django.utils import timezone
from .models import User
from .utils import send_verification_email
import pandas as pd
import io
import uuid


class UserCreateSerializer(serializers.ModelSerializer):
    """Serializer for creating new users"""
    password = serializers.CharField(
        write_only=True,
        validators=[validate_password],
        style={'input_type': 'password'}
    )

    class Meta:
        model = User
        # CWE-200: Don't expose sequential database ID to prevent user enumeration
        fields = [
            'username', 'email', 'first_name', 'last_name',
            'password', 'is_active'
        ]
        extra_kwargs = {
            'password': {'write_only': True},
            'is_active': {'default': True}
        }

    def create(self, validated_data):
        """Create user with hashed password"""
        password = validated_data.pop('password')
        user = User.objects.create(**validated_data)
        user.set_password(password)
        user.save()
        return user


class BulkUserCreateSerializer(serializers.Serializer):
    """Serializer for bulk user creation from file upload"""
    file = serializers.FileField()
    
    def validate_file(self, value):
        """Validate uploaded file format"""
        if not value.name.endswith(('.csv', '.xlsx', '.xls')):
            raise serializers.ValidationError(
                "Only CSV and Excel files are supported."
            )
        return value
    
    def parse_file_data(self, file):
        """Parse uploaded file and return user data"""
        try:
            if file.name.endswith('.csv'):
                df = pd.read_csv(io.StringIO(file.read().decode('utf-8')))
            else:  # Excel files
                df = pd.read_excel(file)
                
            # Convert column names to lowercase for consistency
            df.columns = df.columns.str.lower().str.strip()
            
            # Required columns
            required_columns = ['username', 'email', 'password']
            missing_columns = [col for col in required_columns 
                             if col not in df.columns]
            
            if missing_columns:
                raise serializers.ValidationError(
                    f"Missing required columns: {', '.join(missing_columns)}"
                )
            
            # Optional columns with defaults
            if 'first_name' not in df.columns:
                df['first_name'] = ''
            if 'last_name' not in df.columns:
                df['last_name'] = ''
            if 'is_active' not in df.columns:
                df['is_active'] = True
                
            # Convert DataFrame to list of dictionaries
            users_data = []
            for index, row in df.iterrows():
                user_data = {
                    'username': str(row['username']).strip(),
                    'email': str(row['email']).strip(),
                    'password': str(row['password']).strip(),
                    'first_name': str(row['first_name']).strip() if pd.notna(row['first_name']) else '',
                    'last_name': str(row['last_name']).strip() if pd.notna(row['last_name']) else '',
                    'is_active': bool(row['is_active']) if pd.notna(row['is_active']) else True
                }
                users_data.append(user_data)
                
            return users_data
            
        except Exception as e:
            raise serializers.ValidationError(f"Error parsing file: {str(e)}")
    
    def validate_users_data(self, users_data):
        """Validate each user data and return validation results"""
        valid_users = []
        errors = []
        
        for index, user_data in enumerate(users_data):
            try:
                # Check for duplicate usernames and emails in the file
                usernames_in_file = [u['username'] for u in users_data]
                emails_in_file = [u['email'] for u in users_data]
                
                if usernames_in_file.count(user_data['username']) > 1:
                    errors.append({
                        'row': index + 2,  # +2 because index starts at 0 and we skip header
                        'error': f"Duplicate username '{user_data['username']}' in file"
                    })
                    continue
                    
                if emails_in_file.count(user_data['email']) > 1:
                    errors.append({
                        'row': index + 2,
                        'error': f"Duplicate email '{user_data['email']}' in file"
                    })
                    continue
                
                # Check if username or email already exists in database
                if User.objects.filter(username=user_data['username']).exists():
                    errors.append({
                        'row': index + 2,
                        'error': f"Username '{user_data['username']}' already exists"
                    })
                    continue
                    
                if User.objects.filter(email=user_data['email']).exists():
                    errors.append({
                        'row': index + 2,
                        'error': f"Email '{user_data['email']}' already exists"
                    })
                    continue
                
                # Validate using UserCreateSerializer
                serializer = UserCreateSerializer(data=user_data)
                if serializer.is_valid():
                    valid_users.append(user_data)
                else:
                    error_messages = []
                    for field, field_errors in serializer.errors.items():
                        error_messages.extend([f"{field}: {error}" for error in field_errors])
                    errors.append({
                        'row': index + 2,
                        'error': '; '.join(error_messages)
                    })
                    
            except Exception as e:
                errors.append({
                    'row': index + 2,
                    'error': f"Validation error: {str(e)}"
                })
        
        return valid_users, errors


class UserSerializer(serializers.ModelSerializer):
    """Serializer for user data display"""
    full_name = serializers.SerializerMethodField()
    
    class Meta:
        model = User
        # Include id for frontend rendering (needed for Svelte #each keys)
        fields = [
            'id', 'username', 'email', 'first_name', 'last_name', 'full_name',
            'phone', 'user_type', 'organization_name', 'email_verified',
            'is_active', 'is_staff', 'is_superuser', 'date_joined', 'last_login'
        ]
        read_only_fields = ['id', 'date_joined', 'last_login']
    
    def get_full_name(self, obj):
        """Get user's full name"""
        return f"{obj.first_name} {obj.last_name}".strip() or obj.username


class UserUpdateSerializer(serializers.ModelSerializer):
    """Serializer for updating existing users"""
    
    class Meta:
        model = User
        fields = [
            'first_name', 'last_name', 'phone', 'user_type', 
            'organization_name', 'is_active', 'is_staff'
        ]
    
    def validate(self, attrs):
        """Validate organization name for company users"""
        if attrs.get('user_type') == 'company' and not attrs.get('organization_name'):
            raise serializers.ValidationError({
                'organization_name': 'Organization name is required for company accounts.'
            })
        return attrs


class PasswordChangeSerializer(serializers.Serializer):
    """Serializer for changing user password"""
    new_password = serializers.CharField(
        validators=[validate_password],
        style={'input_type': 'password'}
    )


class UserSignupSerializer(serializers.ModelSerializer):
    """Serializer for user signup"""
    password = serializers.CharField(
        write_only=True,
        validators=[validate_password],
        style={'input_type': 'password'}
    )
    
    class Meta:
        model = User
        fields = [
            'email', 'first_name', 'last_name', 'phone', 
            'user_type', 'organization_name', 'password'
        ]
        extra_kwargs = {
            'first_name': {'required': True},
            'last_name': {'required': True},
            'email': {'required': True},
        }
    
    def validate(self, attrs):
        """Validate organization name for company users"""
        # Check organization name for company users
        if attrs['user_type'] == 'company' and not attrs.get('organization_name'):
            raise serializers.ValidationError({
                'organization_name': 'Organization name is required for company accounts.'
            })
        
        return attrs
    
    def validate_email(self, value):
        """Validate and normalize email, checking for existing registrations"""
        # Normalize: strip whitespace and convert to lowercase
        value = value.strip().lower()

        # Check if this email is already registered
        existing_user = User.objects.filter(email=value).first()
        if existing_user:
            if not existing_user.email_verified:
                raise serializers.ValidationError(
                    'This email is already registered but not yet verified. '
                    'Please check your inbox or request a new verification email.'
                )
            raise serializers.ValidationError(
                'An account with this email already exists. Please sign in instead.'
            )
        return value
    
    def create(self, validated_data):
        """Create user and send verification email"""
        # Create user with email verification token
        user = User.objects.create_user(
            email=validated_data['email'],
            username=validated_data['email'].split('@')[0],  # Generate username from email
            first_name=validated_data['first_name'],
            last_name=validated_data['last_name'],
            phone=validated_data.get('phone', ''),
            user_type=validated_data['user_type'],
            organization_name=validated_data.get('organization_name', ''),
        )
        user.set_password(validated_data['password'])
        
        # Set email verification fields
        user.email_verified = False
        user.email_verification_token = uuid.uuid4()
        user.email_verification_sent_at = timezone.now()
        user.is_active = False  # User inactive until email verified
        user.save()
        
        return user


class EmailVerificationSerializer(serializers.Serializer):
    """Serializer for email verification"""
    email = serializers.EmailField()
    token = serializers.UUIDField()
    
    def validate(self, attrs):
        """Validate email and token combination"""
        try:
            user = User.objects.get(
                email=attrs['email'],
                email_verification_token=attrs['token']
            )
            
            if user.email_verified:
                raise serializers.ValidationError('Email is already verified.')
            
            if not user.is_email_verification_valid():
                raise serializers.ValidationError('Verification token has expired.')
            
            attrs['user'] = user
            return attrs
            
        except User.DoesNotExist:
            raise serializers.ValidationError('Invalid email or verification token.')


class ResendVerificationSerializer(serializers.Serializer):
    """Serializer for resending verification email"""
    email = serializers.EmailField()
    
    def validate_email(self, value):
        """Check if user exists and needs verification"""
        try:
            user = User.objects.get(email=value)
            if user.email_verified:
                raise serializers.ValidationError('Email is already verified.')
            return value
        except User.DoesNotExist:
            raise serializers.ValidationError('No user found with this email address.')


class PasswordResetRequestSerializer(serializers.Serializer):
    """Serializer for requesting a password reset email"""
    email = serializers.EmailField()

    def validate_email(self, value):
        return value.strip().lower()


class PasswordResetConfirmSerializer(serializers.Serializer):
    """Serializer for confirming a password reset"""
    email = serializers.EmailField()
    token = serializers.UUIDField()
    new_password = serializers.CharField(validators=[validate_password])

    def validate(self, attrs):
        from django.utils import timezone
        try:
            user = User.objects.get(
                email=attrs['email'].strip().lower(),
                password_reset_token=attrs['token']
            )
        except User.DoesNotExist:
            raise serializers.ValidationError('Invalid email or reset token.')

        if not user.password_reset_sent_at:
            raise serializers.ValidationError('Invalid reset token.')

        # Token expires after 1 hour
        time_diff = timezone.now() - user.password_reset_sent_at
        if time_diff.total_seconds() > 3600:
            raise serializers.ValidationError('Password reset token has expired. Please request a new one.')

        attrs['user'] = user
        return attrs


class UserProfileSerializer(serializers.ModelSerializer):
    """Serializer for user profile information"""
    class Meta:
        model = User
        # CWE-200: Don't expose sequential database ID to prevent user enumeration
        fields = [
            'email', 'first_name', 'last_name', 'phone',
            'user_type', 'organization_name', 'email_verified',
            'date_joined', 'last_login'
        ]
        read_only_fields = ['email', 'email_verified', 'date_joined', 'last_login']
