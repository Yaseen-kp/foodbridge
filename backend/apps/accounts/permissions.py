from rest_framework.permissions import BasePermission


class IsDonor(BasePermission):
    message = 'Only donors can perform this action.'

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.role == 'donor'
        )


class IsRecipient(BasePermission):
    message = 'Only recipients can perform this action.'

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.role == 'recipient'
        )


class IsVolunteer(BasePermission):
    message = 'Only volunteers can perform this action.'

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.role == 'volunteer'
        )


class IsAdminRole(BasePermission):
    message = 'Admin privileges are required.'

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and (request.user.role == 'admin' or request.user.is_superuser)
        )


class IsOwnerOrAdmin(BasePermission):
    def has_object_permission(self, request, view, obj):
        if request.user.role == 'admin' or request.user.is_superuser:
            return True
        owner = getattr(obj, 'donor', None) or getattr(obj, 'user', None) or getattr(obj, 'recipient', None)
        return owner == request.user
